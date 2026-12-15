// File rules shared by the browser (the upload box shows these limits) and the server (checks the real bytes).
// No config or server-only import here.
import type { Parsed } from "@/lib/platform-auth/types";
import type { FilePurpose } from "@/lib/services/storage/types";

// Shared by the API and the browser (the upload box shows these limits), so no config or server-only import.
export const FILE_RULES: Record<
  FilePurpose,
  {
    types: string[];
    extensions: Record<string, string>;
    maxBytes: number;
    label: string;
  }
> = {
  logo: {
    types: ["image/png", "image/jpeg", "image/svg+xml"],
    extensions: {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/svg+xml": "svg",
    },
    maxBytes: 2_000_000,
    label: "PNG, JPG or SVG up to 2 MB",
  },
  payment_proof: {
    types: ["application/pdf", "image/png", "image/jpeg"],
    extensions: {
      "application/pdf": "pdf",
      "image/png": "png",
      "image/jpeg": "jpg",
    },
    maxBytes: 5_000_000,
    label: "PDF, PNG or JPG up to 5 MB",
  },
};

const fail = (field: string, message: string) => ({
  ok: false as const,
  errors: [{ field, message }],
});

// What the file really is, from its first bytes (the name and the type the browser sends can lie).
const sniff = (bytes: Uint8Array): string | null => {
  const at = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (at(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  const head = new TextDecoder()
    .decode(bytes.subarray(0, 512))
    .trimStart()
    .toLowerCase();
  if (
    head.startsWith("<svg") ||
    (head.startsWith("<?xml") && head.includes("<svg"))
  )
    return "image/svg+xml";
  return null;
};

// An SVG is a document that may carry script: refuse the parts that can run code.
const UNSAFE_SVG =
  /<script|<foreignobject|<iframe|<embed|\son[a-z]+\s*=|javascript:|<!entity/i;

// Checks size and real type against the rules of the purpose. Gives the type and extension to store.
export const checkFile = (
  purpose: FilePurpose,
  bytes: Uint8Array,
): Parsed<{ mimeType: string; extension: string }> => {
  const rule = FILE_RULES[purpose];
  if (bytes.byteLength === 0) return fail("file", "The file is empty.");
  if (bytes.byteLength > rule.maxBytes)
    return fail("file", `The file is too big. Use ${rule.label}.`);
  const mimeType = sniff(bytes);
  if (!mimeType || !rule.types.includes(mimeType))
    return fail("file", `This file type is not allowed. Use ${rule.label}.`);
  if (
    mimeType === "image/svg+xml" &&
    UNSAFE_SVG.test(new TextDecoder().decode(bytes))
  )
    return fail("file", "This SVG contains script and cannot be used.");
  return {
    ok: true,
    value: { mimeType, extension: rule.extensions[mimeType] },
  };
};

// The name shown to people: no folders, no control characters, at most 120 characters.
export const cleanFileName = (name: string): string =>
  (name.split(/[\\/]/).pop() ?? "file")
    .replace(/[\x00-\x1f"]/g, "")
    .trim()
    .slice(0, 120) || "file";

// A size in bytes as "38 GB", "1.5 MB" (1024 steps).
export const formatBytes = (bytes: number): string => {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${i === 0 || value >= 10 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
};
