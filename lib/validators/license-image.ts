export const MAX_LICENSE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedLicenseMimeType = "image/jpeg" | "image/png" | "image/webp";

export interface ValidatedLicenseImage {
  fileName: string;
  mimeType: AllowedLicenseMimeType;
  fileSize: number;
  bytes: Uint8Array<ArrayBuffer>;
}

function detectImageMimeFromMagicBytes(
  bytes: Uint8Array
): AllowedLicenseMimeType | null {
  if (bytes.length < 12) return null;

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

function sanitizeFileName(rawName: string, mimeType: AllowedLicenseMimeType): string {
  const ext =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/webp"
        ? "webp"
        : "jpg";
  const cleaned = rawName
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.+/g, ".")
    .slice(0, 80);
  if (!cleaned || cleaned === ".") {
    return `license-photo.${ext}`;
  }
  return cleaned;
}

export async function validateLicenseImageFile(
  file: File
): Promise<ValidatedLicenseImage> {
  if (file.size <= 0) {
    throw new Error("License photo file is empty.");
  }
  if (file.size > MAX_LICENSE_IMAGE_BYTES) {
    throw new Error("License photo must be 5 MB or smaller.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  const detectedMime = detectImageMimeFromMagicBytes(bytes);
  if (!detectedMime) {
    throw new Error(
      "Invalid image file. Upload a genuine JPEG, PNG, or WebP photo of the medical/hospital license."
    );
  }

  return {
    fileName: sanitizeFileName(file.name, detectedMime),
    mimeType: detectedMime,
    fileSize: bytes.byteLength,
    bytes,
  };
}
