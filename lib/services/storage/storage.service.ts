import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "@/config";
import type { Result } from "@/lib/platform-auth/types";
import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { checkFile, cleanFileName } from "@/utils/file";
import type { FileLink, FilePurpose, PreparedFile } from "./types";

const log = logger.child("storage");

type Tx = Parameters<Parameters<PlatformDb["transaction"]>[0]>[0];

// Server-only. The one place that talks to the object storage (Cloudflare R2). The bucket is private:
// a file is only reachable through a short-lived signed link. The database keeps the key of the file
// (`stored_files.storage_key`), never a URL, because a signed link stops working after a few minutes.
export class StorageService {
  // One client, kept on globalThis so dev reloads reuse it. It is rebuilt when the settings change,
  // so a corrected key or endpoint works without restarting the server.
  private s3(): S3Client {
    const g = globalThis as unknown as {
      storageClient?: { signature: string; client: S3Client };
    };
    const { region, endpoint, accessKeyId, secretAccessKey } = config.storage;
    const signature = [region, endpoint, accessKeyId, secretAccessKey].join(
      "|",
    );
    if (g.storageClient?.signature !== signature) {
      g.storageClient = {
        signature,
        client: new S3Client({
          region,
          endpoint,
          credentials: { accessKeyId, secretAccessKey },
        }),
      };
    }
    return g.storageClient.client;
  }

  // Saves one file under `key` (for example "northfield/logo/<uuid>.png").
  //   await storage.upload({ key, body: bytes, contentType: "image/png" });
  async upload({
    key,
    body,
    contentType,
  }: {
    key: string;
    body: Uint8Array;
    contentType: string;
  }): Promise<void> {
    await this.s3().send(
      new PutObjectCommand({
        Bucket: config.storage.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    log.info("file uploaded", { key, bytes: body.byteLength });
  }

  // A link that downloads or shows the file for `ttlSec` seconds. `fileName` is what a download is called.
  async signedUrl(
    key: string,
    {
      fileName,
      ttlSec = config.storage.signedUrlTtlSec,
    }: { fileName?: string; ttlSec?: number } = {},
  ): Promise<string> {
    const disposition = fileName
      ? `inline; filename="${fileName.replace(/["\\\r\n]/g, "_")}"`
      : undefined;
    return getSignedUrl(
      this.s3(),
      new GetObjectCommand({
        Bucket: config.storage.bucket,
        Key: key,
        ResponseContentDisposition: disposition,
      }),
      { expiresIn: ttlSec },
    );
  }

  async remove(key: string): Promise<void> {
    await this.s3().send(
      new DeleteObjectCommand({ Bucket: config.storage.bucket, Key: key }),
    );
    log.info("file removed", { key });
  }

  // ---- Files of the platform (logo, payment proof) -------------------------------------------------
  // There is no files API: the API that owns the file (institution, payment...) calls these methods inside
  // its own logic, so the file and the record it belongs to are saved together. The file bytes live in the
  // bucket; the database only keeps their description in `stored_files` (key, name, type, size).
  //
  //   const file = await storage.prepare("logo", tenant.slug, upload);   // checks it and puts it in the bucket
  //   try {
  //     await db.transaction(async (tx) => {
  //       const row = await storage.record(tx, file.data, { tenantId, uploadedById });  // the stored_files row
  //       await tx.orm.public.Tenant.where({ id: tenantId }).updateAll({ logoFileId: row.id });
  //     });
  //   } catch (err) { await storage.discard(file.data); throw err; }       // never leave an orphan

  // Checks the file by its real bytes and saves it as "<slug>/<purpose>/<uuid>.<ext>".
  async prepare(
    purpose: FilePurpose,
    slug: string,
    upload: { fileName: string; bytes: Uint8Array },
  ): Promise<Result<PreparedFile>> {
    const checked = checkFile(purpose, upload.bytes);
    if (!checked.ok)
      return {
        ok: false,
        error: { code: "VALIDATION_ERROR", details: checked.errors },
      };
    const { mimeType, extension } = checked.value;

    const key = `${slug}/${purpose}/${randomUUID()}.${extension}`;
    await this.upload({ key, body: upload.bytes, contentType: mimeType });
    return {
      ok: true,
      data: {
        key,
        fileName: cleanFileName(upload.fileName),
        mimeType,
        sizeBytes: upload.bytes.byteLength,
        purpose,
      },
    };
  }

  // The `stored_files` row of a prepared file. Pass your transaction so it is saved with your own change.
  record(
    tx: Tx,
    file: PreparedFile,
    owner: { tenantId: string; uploadedById: string },
  ) {
    return tx.orm.public.StoredFile.create({
      tenantId: owner.tenantId,
      purpose: file.purpose,
      storageKey: file.key,
      fileName: file.fileName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      uploadedById: owner.uploadedById,
    });
  }

  // Removes a prepared file again (its row failed to save). Never throws: a leftover object is only logged.
  async discard(file: Pick<PreparedFile, "key">): Promise<void> {
    await this.remove(file.key).catch((err) =>
      log.error("could not remove an unused file", {
        key: file.key,
        error: err instanceof Error ? err.message : err,
      }),
    );
  }

  // True when the saved file `id` has exactly these bytes. Used to skip an upload of the same file again,
  // so a repeated save never fills the bucket with copies. The size is checked first: only a file of the
  // same size is downloaded and compared.
  async sameBytes(
    id: string,
    bytes: Uint8Array,
    db: PlatformDb = dbService.platform(),
  ): Promise<boolean> {
    const row = await db.orm.public.StoredFile.where({ id }).first();
    if (!row || row.sizeBytes !== bytes.byteLength) return false;
    try {
      const res = await this.s3().send(
        new GetObjectCommand({
          Bucket: config.storage.bucket,
          Key: row.storageKey,
        }),
      );
      const saved = await res.Body?.transformToByteArray();
      return !!saved && Buffer.compare(saved, bytes) === 0;
    } catch (err) {
      log.warn("could not compare with the saved file", {
        error: err instanceof Error ? err.message : err,
      });
      return false; // when unsure, treat it as a new file
    }
  }

  // Removes a saved file: its row and its object. Call it after the record that pointed at it was changed.
  async delete(
    id: string,
    db: PlatformDb = dbService.platform(),
  ): Promise<void> {
    const row = await db.orm.public.StoredFile.where({ id }).first();
    if (!row) return;
    await db.orm.public.StoredFile.where({ id }).deleteAll();
    await this.discard({ key: row.storageKey });
  }

  // A link (valid a few minutes) to show or download one stored file. Null when there is no such file.
  async link(
    id: string,
    db: PlatformDb = dbService.platform(),
  ): Promise<FileLink | null> {
    const row = await db.orm.public.StoredFile.where({ id }).first();
    if (!row) return null;
    return {
      url: await this.signedUrl(row.storageKey, { fileName: row.fileName }),
      expiresInSec: config.storage.signedUrlTtlSec,
      fileName: row.fileName,
      mimeType: row.mimeType,
    };
  }

  // Links for many files at once (one query), for a list. A file that is missing, or a storage that is
  // not set up, only leaves its link out: a list must still show.
  async links(
    ids: string[],
    db: PlatformDb = dbService.platform(),
  ): Promise<Map<string, string>> {
    const urls = new Map<string, string>();
    if (!ids.length) return urls;
    try {
      const rows = await db.orm.public.StoredFile.where((r) =>
        r.id.in(ids),
      ).all();
      await Promise.all(
        rows.map(async (row) =>
          urls.set(
            row.id,
            await this.signedUrl(row.storageKey, { fileName: row.fileName }),
          ),
        ),
      );
    } catch (err) {
      log.warn("file links could not be made", {
        error: err instanceof Error ? err.message : err,
      });
    }
    return urls;
  }
}

export const storage = new StorageService();
