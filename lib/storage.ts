import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_RECORD_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export type AllowedRecordMimeType =
  | "application/pdf"
  | "image/jpeg"
  | "image/png"
  | "image/webp";

export interface StoredFileResult {
  fileUrl: string;
  fileName: string;
  mimeType: AllowedRecordMimeType;
  fileSize: number;
  storageBackend: "vercel-blob" | "local";
}

const LOCAL_UPLOAD_DIR = path.join(process.cwd(), ".uploads");

const MIME_TO_EXT: Record<AllowedRecordMimeType, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const EXT_TO_MIME: Record<string, AllowedRecordMimeType> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function detectRecordMimeFromMagicBytes(
  bytes: Uint8Array
): AllowedRecordMimeType | null {
  if (bytes.length < 12) return null;

  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export async function validateAndStoreMedicalFile(
  file: File
): Promise<StoredFileResult> {
  if (file.size <= 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (file.size > MAX_RECORD_FILE_BYTES) {
    throw new Error("File must be 10 MB or smaller.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  const mimeType = detectRecordMimeFromMagicBytes(bytes);
  if (!mimeType) {
    throw new Error(
      "Unsupported file type. Upload a genuine PDF, JPEG, PNG, or WebP document."
    );
  }

  const ext = MIME_TO_EXT[mimeType];
  const storedName = `${randomUUID()}.${ext}`;
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  if (blobToken) {
    const res = await fetch(
      `https://blob.vercel-storage.com/medical-records/${storedName}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${blobToken}`,
          "Content-Type": mimeType,
          "x-api-version": "7",
        },
        body: Buffer.from(bytes),
      }
    );

    if (res.ok) {
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        return {
          fileUrl: data.url,
          fileName: storedName,
          mimeType,
          fileSize: bytes.byteLength,
          storageBackend: "vercel-blob",
        };
      }
    }
  }

  // Private local development fallback (outside public/, served only via RBAC /api/files/[filename])
  await mkdir(LOCAL_UPLOAD_DIR, { recursive: true });
  const targetPath = path.join(LOCAL_UPLOAD_DIR, storedName);
  await writeFile(targetPath, bytes);

  return {
    fileUrl: `/api/files/${storedName}`,
    fileName: storedName,
    mimeType,
    fileSize: bytes.byteLength,
    storageBackend: "local",
  };
}

const SAFE_STORED_NAME_REGEX = /^[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/;

export function isSafeStoredFilename(filename: string): boolean {
  return SAFE_STORED_NAME_REGEX.test(filename);
}

export async function readLocalStoredFile(filename: string): Promise<{
  bytes: Uint8Array;
  mimeType: AllowedRecordMimeType;
} | null> {
  if (!isSafeStoredFilename(filename)) {
    return null;
  }

  const ext = filename.split(".").pop() ?? "";
  const mimeType = EXT_TO_MIME[ext];
  if (!mimeType) return null;

  const targetPath = path.join(LOCAL_UPLOAD_DIR, filename);
  try {
    const buf = await readFile(targetPath);
    return { bytes: new Uint8Array(buf), mimeType };
  } catch {
    return null;
  }
}
