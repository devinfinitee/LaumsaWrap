"use client";

import { useRef, useState } from "react";
import { Check, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckboxField, TextField } from "@/components/ui/field";
import {
  MAX_INPUT_BYTES,
  compressImage,
  formatBytes,
  ImagePreparationError,
} from "@/lib/utils/image-compression";

/**
 * A photo after the browser has resized and re-encoded it. `src` is the
 * compressed data URL that gets stored with the Wrapped document; the size
 * fields only feed the before/after summary.
 */
export type DraftPhoto = {
  id: string;
  src: string;
  caption: string;
  consent: boolean;
  originalBytes: number;
  bytes: number;
};

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export function PhotoUploader({
  max,
  photos,
  onChange,
  error,
}: {
  max: number;
  photos: DraftPhoto[];
  onChange: (photos: DraftPhoto[]) => void;
  error?: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const remaining = Math.max(0, max - photos.length);

  function update(index: number, patch: Partial<DraftPhoto>) {
    onChange(
      photos.map((photo, current) =>
        current === index ? { ...photo, ...patch } : photo,
      ),
    );
  }

  function remove(index: number) {
    onChange(photos.filter((_, current) => current !== index));
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);

    const accepted = Array.from(fileList).slice(0, remaining);
    if (accepted.length === 0) return;

    setBusy(true);
    const next: DraftPhoto[] = [];

    for (const file of accepted) {
      if (file.size > MAX_INPUT_BYTES) {
        setLocalError(
          `${file.name} is larger than 15 MB. Please choose a smaller photo.`,
        );
        continue;
      }

      try {
        const compressed = await compressImage(file);
        next.push({
          id: crypto.randomUUID(),
          src: compressed.dataUrl,
          caption: "",
          consent: false,
          originalBytes: file.size,
          bytes: compressed.bytes,
        });
      } catch (error) {
        setLocalError(
          error instanceof ImagePreparationError
            ? `${file.name}: ${error.message}`
            : `${file.name} could not be read. Choose a JPEG, PNG or WebP.`,
        );
      }
    }

    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
    if (next.length > 0) onChange([...photos, ...next]);
  }

  const totalOriginal = photos.reduce((sum, photo) => sum + photo.originalBytes, 0);
  const totalBytes = photos.reduce((sum, photo) => sum + photo.bytes, 0);

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept={`${ACCEPTED.join(",")},image/heic,image/heif,.heic,.heif`}
        multiple
        className="sr-only"
        onChange={(event) => void handleFiles(event.target.files)}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={() => inputRef.current?.click()}
          disabled={busy || remaining === 0}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <ImagePlus className="size-4" aria-hidden />
          )}
          {busy ? "Preparing…" : "Add a photo"}
        </Button>
        <p className="text-[11.5px] text-on-surface-variant">
          {photos.length} of {max} added · JPEG, PNG, WebP or HEIC · up to 15 MB
        </p>
      </div>

      {localError ? (
        <p role="alert" className="text-[12px] font-medium text-on-error-container">
          {localError}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-[12px] font-medium text-on-error-container">
          {error}
        </p>
      ) : null}

      {photos.length === 0 ? (
        <p className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low p-4 text-[12.5px] leading-relaxed text-on-surface-variant">
          Photos are optional, but they are what make the Wrapped feel like
          yours. Up to {max}. Each is resized and compressed in your browser
          before it is uploaded, and location data is stripped.
        </p>
      ) : (
        <ul className="space-y-3">
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4"
            >
              <div className="flex gap-3">
                <div className="size-20 shrink-0 overflow-hidden rounded-full ring-1 ring-gold/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.src}
                    alt=""
                    className="size-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-on-surface-variant">
                      {formatBytes(photo.originalBytes)} → {formatBytes(photo.bytes)}
                    </p>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant hover:text-error"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Remove
                    </button>
                  </div>

                  <TextField
                    label="Caption (optional)"
                    value={photo.caption}
                    maxLength={60}
                    placeholder="Posting group, 3 a.m."
                    hint={`${photo.caption.length}/60`}
                    onChange={(event) =>
                      update(index, { caption: event.target.value })
                    }
                  />
                </div>
              </div>

              <div className="mt-3">
                <CheckboxField
                  label="I have the right to use this photo, and anyone in it has agreed to it appearing on my Wrapped."
                  checked={photo.consent}
                  onChange={(event) =>
                    update(index, { consent: event.target.checked })
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {photos.length > 0 ? (
        <div className="flex items-center gap-2 rounded-lg bg-warm-cream px-3.5 py-2.5 text-[12px] text-on-surface-variant">
          <Check className="size-3.5 shrink-0 text-primary" aria-hidden />
          Total: {formatBytes(totalOriginal)} → {formatBytes(totalBytes)} after
          compression.
        </div>
      ) : null}
    </div>
  );
}
