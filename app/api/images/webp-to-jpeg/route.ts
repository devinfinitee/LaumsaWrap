import { NextResponse } from "next/server";
import { isWebpSource } from "@/lib/wrapped/carousel";

/**
 * WebP -> JPEG fallback for older iOS/Android browsers that cannot decode
 * WebP. The participant photos and the brand logo can arrive as WebP data
 * URLs or local .webp assets; this route converts one small image on demand
 * and returns a JPEG data URL that the card can display and export.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DATA_URL_LENGTH = 2_400_000;
const MAX_BYTES = 2_400_000;

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function isWebpBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}

async function readWebpBytes(
  payload: unknown,
  requestUrl: string,
): Promise<Buffer | null> {
  if (!payload || typeof payload !== "object") return null;
  const body = payload as { dataUrl?: unknown; url?: unknown };

  if (typeof body.dataUrl === "string") {
    if (body.dataUrl.length > MAX_DATA_URL_LENGTH) return null;
    if (!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/i.test(body.dataUrl)) {
      return null;
    }
    const comma = body.dataUrl.indexOf(",");
    return Buffer.from(body.dataUrl.slice(comma + 1), "base64");
  }

  if (typeof body.url === "string") {
    if (!body.url.startsWith("/") || body.url.startsWith("//")) return null;
    if (!isWebpSource(body.url)) return null;
    const origin = new URL(requestUrl).origin;
    const target = new URL(body.url, origin);
    if (target.origin !== origin) return null;

    const response = await fetch(target);
    if (!response.ok) return null;
    const declared = Number(response.headers.get("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > MAX_BYTES) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > MAX_BYTES) return null;
    return buffer;
  }

  return null;
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorResponse("Send a WebP image to convert.", 400);
  }

  let bytes: Buffer | null;
  try {
    bytes = await readWebpBytes(payload, request.url);
  } catch {
    return errorResponse("The image could not be read.", 400);
  }

  if (!bytes || bytes.length === 0) {
    return errorResponse("Send a WebP image to convert.", 400);
  }
  if (!isWebpBuffer(bytes)) {
    return errorResponse("That file is not a WebP image.", 400);
  }

  try {
    const sharpModule = await import("sharp");
    const jpeg = await sharpModule
      .default(bytes)
      .rotate()
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return NextResponse.json(
      { dataUrl: `data:image/jpeg;base64,${jpeg.toString("base64")}` },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[webp-to-jpeg] conversion failed:",
      (error as Error).message,
    );
    return errorResponse("The image could not be converted.", 500);
  }
}
