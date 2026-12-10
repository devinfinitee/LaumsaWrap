"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 15 * 1024 * 1024;

async function compress(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("Choose an image under 15 MB.");
  const heic = ["image/heic", "image/heif"].includes(file.type.toLowerCase()) || /\.hei[cf]$/i.test(file.name);
  if (!ACCEPTED.includes(file.type.toLowerCase()) && !heic) throw new Error("Choose a JPEG, PNG, WebP or HEIC image.");
  let source: Blob = file;
  if (heic) {
    const converter = (await import("heic2any")).default;
    const converted = await converter({ blob: file, toType: "image/jpeg", quality: 0.9 });
    source = Array.isArray(converted) ? converted[0] : converted;
  }
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    let side = 1600;
    let quality = 0.8;
    let blob: Blob | null = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (blob && blob.size <= 400 * 1024) break;
      if (quality > 0.6) quality = Math.max(0.6, quality - 0.1);
      else side = Math.round(side * 0.82);
    }
    if (!blob || blob.size > 400 * 1024) throw new Error("Could not compress this image enough. Choose another photo.");
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read the photo."));
      reader.readAsDataURL(blob!);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function NomineePhotoInput({ value, onChange, error }: { value: string; onChange: (value: string) => void; error?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");
  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    setLocalError("");
    try { onChange(await compress(file)); }
    catch (e) { setLocalError(e instanceof Error ? e.message : "Could not read that photo."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  return <div className="mt-4 space-y-2">
    <p className="text-[12px] font-medium text-on-surface">Nominee photo</p>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
    <div className="flex flex-wrap items-center gap-3">
      {value ? <img src={value} alt="Nominee preview" className="size-16 rounded-full object-cover ring-2 ring-gold/60" /> : null}
      <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
        {busy ? "Preparing…" : value ? "Replace photo" : "Add photo"}
      </Button>
      {value ? <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}><Trash2 className="size-4" aria-hidden />Remove</Button> : null}
    </div>
    <p className="text-[11px] text-on-surface-variant">JPEG, PNG, WebP or HEIC; compressed and location metadata removed.</p>
    {localError || error ? <p role="alert" className="text-[11.5px] text-on-error-container">{localError || error}</p> : null}
  </div>;
}
