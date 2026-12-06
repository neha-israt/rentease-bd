import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ApiError } from "@/lib/api";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function uploadDir(): string {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./data/uploads");
}

export function isValidUploadName(name: string): boolean {
  return /^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/i.test(name);
}

function detectImage(buffer: Buffer): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function saveScreenshot(file: File): Promise<string> {
  if (file.size === 0) throw new ApiError("The uploaded file is empty", 400);
  if (file.size > MAX_UPLOAD_BYTES) throw new ApiError("Screenshot must be 5 MB or smaller", 400);
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImage(buffer);
  if (!detected) throw new ApiError("Screenshot must be a JPG, PNG or WebP image", 400);
  const dir = uploadDir();
  await fs.mkdir(dir, { recursive: true });
  const filename = `${randomUUID()}.${detected.ext}`;
  await fs.writeFile(path.join(dir, filename), buffer, { mode: 0o600 });
  return filename;
}

export async function deleteScreenshot(filename: string): Promise<void> {
  if (!isValidUploadName(filename)) return;
  try {
    await fs.unlink(path.join(uploadDir(), filename));
  } catch {
    // Best effort cleanup.
  }
}

export async function readScreenshot(filename: string): Promise<{ data: Buffer; mime: string } | null> {
  if (!isValidUploadName(filename)) return null;
  const dir = uploadDir();
  const filePath = path.resolve(dir, filename);
  if (!filePath.startsWith(dir + path.sep)) return null;
  try {
    const data = await fs.readFile(filePath);
    const detected = detectImage(data);
    return { data, mime: detected?.mime ?? "application/octet-stream" };
  } catch {
    return null;
  }
}
