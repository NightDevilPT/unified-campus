// Types of the files feature. `import type` from the browser too.
export type FilePurpose = "logo" | "payment_proof";

// A short-lived link to show or download one file.
export type FileLink = {
  url: string;
  expiresInSec: number;
  fileName: string;
  mimeType: string;
};

// A file that is already in the storage and waits for its `stored_files` row.
export type PreparedFile = {
  key: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  purpose: FilePurpose;
};
