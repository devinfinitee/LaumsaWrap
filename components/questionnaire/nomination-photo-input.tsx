"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/field";
import {
  compressImage,
  formatBytes,
  ImagePreparationError,
} from "@/lib/utils/image-compression";
import { cn } from "@/lib/utils/text";

export type NominationPhotoValue = {
  dataUrl: string;
  consent: boolean;
  originalBytes?: number;
  bytes?: number;
};

/**
 * One nominee photo per award. The image is resized and re-encoded in the
 * browser before it joins the questionnaire payload, so the server receives a
 * small, metadata-free WebP (or JPEG fallback).
 */
export function NominationPhotoInput({
  value,
  onChange,
  error,
  label = "Photo of your nominee (optional)",
}: {
  value: NominationPhotoValue | null | undefined;
  onChange: (value: NominationPhotoValue | null) => void;
  error?: string;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setLocalError(null);
    setBusy(true);
    try {
      const compressed = await compressImage(file, {
        maxSide: 1200,
        targetBytes: 220 * 1024,
        minQuality: 0.55,
        minSide: 360,
      });
      onChange({
        dataUrl: compressed.dataUrl,
        consent: value?.consent ?? false,
        originalBytes: file.size,
        bytes: compressed.bytes,
      });
    } catch (error) {
      setLocalError(
        error instanceof ImagePreparationError
          ? error.message
          : "That photo could not be read. Choose a JPEG, PNG, WebP or HEIC image.",
      );
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-on-surface">{label}</p>
        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant hover:text-error"
          >
            <Trash2 className="size-3.5" aria-hidden />
            Remove photo
          </button>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        className="sr-only"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      <div className="mt-2.5 flex items-center gap-3">
        <div
          className={cn(
            "grid size-16 shrink-0 place-items-center overflow-hidden rounded-full ring-1",
            value ? "bg-surface-container ring-gold/70" : "bg-surface-container ring-outline-variant",
          )}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value.dataUrl} alt="" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-5 text-on-surface-variant" aria-hidden />
          )}
        </div>

        <div className="min-w-0 flex-1">
          {value ? (
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-on-surface-variant">
              {typeof value.originalBytes === "number" && typeof value.bytes === "number"
                ? `${formatBytes(value.originalBytes)} → ${formatBytes(value.bytes)}`
                : "Ready to include"}
            </p>
          ) : (
            <p className="text-[11px] leading-relaxed text-on-surface-variant">
              A clear, recent photo makes this award section feel like them.
            </p>
          )}

          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="mt-2"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <ImagePlus className="size-3.5" aria-hidden />
            )}
            {busy ? "Preparing photo…" : value ? "Choose another" : "Add a photo"}
          </Button>
        </div>
      </div>

      {value ? (
        <div className="mt-3">
          <CheckboxField
            label="I have permission to use this photo of my nominee."
            checked={value.consent}
            onChange={(event) =>
              onChange({ ...value, consent: event.target.checked })
            }
          />
        </div>
      ) : null}

      {localError ? (
        <p role="alert" className="mt-2 text-[11.5px] font-medium text-on-error-container">
          {localError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-[11.5px] font-medium text-on-error-container">
          {error}
        </p>
      ) : null}
    </div>
  );
}
