/**
 * Browser-side image preparation.
 *
 * Every photo is resized, re-encoded and stripped of metadata before it leaves
 * the participant's browser. Re-encoding through a canvas removes EXIF data,
 * including GPS coordinates. HEIC/HEIF files are converted first because most
 * browsers cannot decode them directly.
 */

export const MAX_INPUT_BYTES = 15 * 1024 * 1024;
export const DEFAULT_TARGET_BYTES = 400 * 1024;
export const DEFAULT_MAX_SIDE = 1600;

const HEIC_TYPES = new Set(["image/heic", "image/heif", "image/heic-sequence"]);
const HEIC_EXTENSION = /\.(heic|heif)$/i;

export type CompressedImage = {
  dataUrl: string;
  bytes: number;
  mime: "image/webp" | "image/jpeg";
  width: number;
  height: number;
};

export class ImagePreparationError extends Error {
  code: "too_large" | "heic_failed" | "decode_failed" | "encode_failed";

  constructor(code: ImagePreparationError["code"], message: string) {
    super(message);
    this.name = "ImagePreparationError";
    this.code = code;
  }
}

export function isHeicFile(file: File): boolean {
  return HEIC_TYPES.has(file.type.toLowerCase()) || HEIC_EXTENSION.test(file.name);
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function convertHeic(file: File): Promise<Blob> {
  try {
    const mod = await import("heic2any");
    const result = await mod.default({
      blob: file,
      toType: "image/jpeg",
      quality: 0.9,
    });
    const blob = Array.isArray(result) ? result[0] : result;
    if (!blob) throw new Error("empty conversion");
    return blob;
  } catch {
    throw new ImagePreparationError(
      "heic_failed",
      "That HEIC photo could not be converted. Please choose a JPEG or PNG instead.",
    );
  }
}

async function decodeBlob(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawResized(
  image: HTMLImageElement,
  maxSide: number,
): HTMLCanvasElement {
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = Math.min(1, maxSide / Math.max(1, longest));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new ImagePreparationError("encode_failed", "Could not prepare the image.");
  }
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

function toBlob(
  canvas: HTMLCanvasElement,
  type: "image/webp" | "image/jpeg",
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(
              new ImagePreparationError(
                "encode_failed",
                "Could not compress the image.",
              ),
            ),
      type,
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(
        new ImagePreparationError("decode_failed", "Could not read the image."),
      );
    reader.readAsDataURL(blob);
  });
}

/**
 * Resize the longest side, encode as WebP (JPEG fallback), then step quality
 * down from 0.8 to 0.6 and shrink dimensions until the result fits the target.
 */
export async function compressImage(
  file: File,
  options: {
    maxSide?: number;
    targetBytes?: number;
    minQuality?: number;
    minSide?: number;
  } = {},
): Promise<CompressedImage> {
  if (file.size > MAX_INPUT_BYTES) {
    throw new ImagePreparationError(
      "too_large",
      "That file is larger than 15 MB. Please choose a smaller photo.",
    );
  }

  const source = isHeicFile(file) ? await convertHeic(file) : file;
  let image: HTMLImageElement;
  try {
    image = await decodeBlob(source);
  } catch {
    throw new ImagePreparationError(
      "decode_failed",
      isHeicFile(file)
        ? "That HEIC photo could not be read. Please choose a JPEG or PNG instead."
        : "That image could not be read. Please choose a JPEG, PNG or WebP.",
    );
  }

  const maxSide = options.maxSide ?? DEFAULT_MAX_SIDE;
  const targetBytes = options.targetBytes ?? DEFAULT_TARGET_BYTES;
  const minQuality = options.minQuality ?? 0.6;
  const minSide = options.minSide ?? 480;

  let quality = 0.8;
  let currentSide = maxSide;
  let blob = await toBlob(drawResized(image, currentSide), "image/webp", quality);

  while (blob.size > targetBytes && quality > minQuality) {
    quality = Math.max(minQuality, quality - 0.1);
    blob = await toBlob(drawResized(image, currentSide), "image/webp", quality);
  }

  // WebP is broadly supported, but Safari versions before 14 disagree. In that
  // case the canvas silently returns a PNG; fall back to JPEG for the size loop.
  if (blob.type === "image/png") {
    quality = 0.8;
    blob = await toBlob(drawResized(image, currentSide), "image/jpeg", quality);
    while (blob.size > targetBytes && quality > minQuality) {
      quality = Math.max(minQuality, quality - 0.1);
      blob = await toBlob(drawResized(image, currentSide), "image/jpeg", quality);
    }
  }

  let guard = 0;
  while (blob.size > targetBytes && currentSide > minSide && guard < 10) {
    currentSide = Math.round(currentSide * 0.82);
    blob = await toBlob(
      drawResized(image, currentSide),
      blob.type === "image/jpeg" ? "image/jpeg" : "image/webp",
      0.6,
    );
    guard += 1;
  }

  const mime = blob.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  const dataUrl = await blobToDataUrl(blob);
  const lastCanvas = drawResized(image, currentSide);

  return {
    dataUrl,
    bytes: blob.size,
    mime,
    width: lastCanvas.width,
    height: lastCanvas.height,
  };
}
