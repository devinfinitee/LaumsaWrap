"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Share2,
} from "lucide-react";
import type { WrappedSlide } from "@/types";
import { Button, buttonStyles } from "@/components/ui/button";
import {
  WrappedSlideCard,
  WrappedSlidePreview,
  slideBackground,
  slideName,
  waitForImages,
} from "@/components/wrapped/wrapped-deck";
import { recordWrapAdminAction } from "@/lib/actions/wraps";

type AdminAction = "open" | "download" | "share";
type ShareChannel = "web_share" | "copy_link" | "whatsapp";

export function AdminWrapViewer({
  wrapId,
  slides,
  participantName,
  year,
  association,
  socialDirector,
  adminOnly,
}: {
  wrapId: string;
  slides: WrappedSlide[];
  participantName: string;
  year: number;
  association: string;
  socialDirector: string;
  adminOnly: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const active = slides[index] ?? slides[0];
  const cardPath = `/wrapped/${wrapId}`;
  const cardUrl = origin ? `${origin}${cardPath}` : cardPath;
  const shareText = `${participantName}'s Friendship Wrapped ${year}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${shareText}: ${cardUrl}`,
  )}`;

  if (!active) {
    return (
      <p className="text-[12.5px] text-on-surface-variant">
        This card has no slides yet.
      </p>
    );
  }

  function log(
    action: AdminAction,
    extra: { channel?: ShareChannel; slide?: number } = {},
  ) {
    return recordWrapAdminAction({
      wrapId,
      action,
      ...(extra.channel ? { channel: extra.channel } : {}),
      ...(extra.slide !== undefined ? { slide: extra.slide } : {}),
    });
  }

  async function renderPng(): Promise<{ dataUrl: string; blob: Blob } | null> {
    const node = exportRef.current;
    if (!node) return null;
    await document.fonts.ready;
    await waitForImages(node);
    const { toPng } = await import("html-to-image");
    const dataUrl = await toPng(node, {
      width: 1080,
      height: 1920,
      pixelRatio: 1,
      cacheBust: true,
      backgroundColor: slideBackground(active),
    });
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return { dataUrl, blob };
  }

  async function downloadPng() {
    setError(null);
    setMessage(null);
    setBusy("download");
    try {
      const rendered = await renderPng();
      if (!rendered) throw new Error("Export node missing");
      const anchor = document.createElement("a");
      anchor.href = rendered.dataUrl;
      anchor.download = `friendship-wrapped-${year}-${index + 1}.png`;
      anchor.click();
      const result = await log("download", { slide: index });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage("PNG saved at 1080 × 1920 and the download was logged.");
    } catch (renderError) {
      console.error("Card export failed", renderError);
      setError("The PNG could not be created. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function shareImage() {
    setError(null);
    setMessage(null);
    setBusy("share");
    try {
      const rendered = await renderPng();
      if (!rendered) throw new Error("Export node missing");
      const file = new File(
        [rendered.blob],
        `friendship-wrapped-${year}-${index + 1}.png`,
        { type: "image/png" },
      );
      const canShareFiles =
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });

      if (!canShareFiles) {
        setMessage(
          "Image sharing is not available in this browser. Use Copy link or Send on WhatsApp below.",
        );
        return;
      }

      try {
        await navigator.share({
          files: [file],
          title: `Friendship Wrapped ${year}`,
          text: shareText,
        });
      } catch (shareError) {
        if ((shareError as Error).name === "AbortError") return;
        setMessage(
          "The share sheet could not open. Use Copy link or Send on WhatsApp below.",
        );
        return;
      }

      const result = await log("share", { channel: "web_share", slide: index });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      setMessage("Image shared and the share was logged.");
    } catch (renderError) {
      console.error("Card share failed", renderError);
      setError("The image could not be prepared for sharing. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function copyLink() {
    setError(null);
    setMessage(null);
    try {
      const url = new URL(cardPath, window.location.origin).toString();
      await navigator.clipboard.writeText(url);
    } catch {
      setError(
        "The link could not be copied. Open it and copy the address instead.",
      );
      return;
    }
    const result = await log("share", { channel: "copy_link" });
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setMessage("Card link copied and the share was logged.");
  }

  const previous = () => setIndex((current) => Math.max(0, current - 1));
  const next = () =>
    setIndex((current) => Math.min(slides.length - 1, current + 1));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={cardPath}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void log("open")}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          <ExternalLink className="size-3.5" aria-hidden />
          Open link
        </a>
        <Button
          size="sm"
          onClick={() => void downloadPng()}
          disabled={busy !== null}
        >
          <Download className="size-3.5" aria-hidden />
          {busy === "download" ? "Saving…" : "Download PNG"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void shareImage()}
          disabled={busy !== null}
        >
          <Share2 className="size-3.5" aria-hidden />
          {busy === "share" ? "Preparing…" : "Share"}
        </Button>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.12em] text-on-surface-variant">
          1080 × 1920
        </span>
      </div>

      {adminOnly ? (
        <p className="rounded-md border border-gold/40 bg-gold/10 px-3 py-2 text-[11.5px] leading-relaxed text-[#6b531f]">
          This card is not public yet. The link only opens for signed-in admins
          until it is published and the participant has consented.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-[12px] font-medium text-on-error-container">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="text-[12px] font-medium text-primary">
          {message}
        </p>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-on-surface-variant">
            <span className="tabular-nums">
              Slide {index + 1} of {slides.length}
            </span>
            <span aria-hidden className="mx-1.5 opacity-50">
              ·
            </span>
            <span className="text-primary">{slideName(active)}</span>
          </p>
          <div className="mx-auto w-full max-w-[420px]">
            <WrappedSlidePreview
              slide={active}
              year={year}
              association={association}
              socialDirector={socialDirector}
              participantName={participantName}
            />
          </div>

          <div className="mx-auto mt-3 grid max-w-[420px] grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={previous}
              disabled={index === 0}
            >
              <ChevronLeft className="size-4" aria-hidden />
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={next}
              disabled={index === slides.length - 1}
            >
              Next
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>

          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {slides.map((slide, slideIndex) => (
              <button
                key={`${slide.kind}-${slideIndex}`}
                type="button"
                onClick={() => setIndex(slideIndex)}
                aria-pressed={slideIndex === index}
                aria-label={`Show slide ${slideIndex + 1}: ${slideName(slide)}`}
                className={
                  slideIndex === index
                    ? "rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-on-primary"
                    : "rounded-full border border-outline-variant px-2.5 py-1 text-[11px] text-on-surface hover:border-primary hover:text-primary"
                }
              >
                {slideIndex + 1}. {slideName(slide)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-on-surface-variant">
            Phone preview
          </p>
          <div className="mx-auto w-[250px] rounded-[2rem] border-[10px] border-[#1b1715] bg-[#1b1715] shadow-[0_20px_45px_-25px_rgba(0,0,0,0.55)]">
            <div className="overflow-hidden rounded-[1.35rem]">
              <WrappedSlidePreview
                slide={active}
                year={year}
                association={association}
                socialDirector={socialDirector}
                participantName={participantName}
              />
            </div>
          </div>
          <p className="mt-2 text-center text-[10.5px] leading-relaxed text-on-surface-variant">
            The same 9:16 card at phone width.
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
          Share the card link
        </p>
        <p className="mt-1.5 break-all rounded-md bg-surface-container-lowest px-3 py-2 font-mono text-[11.5px] text-on-surface-variant">
          {cardUrl}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void copyLink()}>
            <Copy className="size-3.5" aria-hidden />
            Copy link
          </Button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void log("share", { channel: "whatsapp" })}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <MessageCircle className="size-3.5" aria-hidden />
            Send on WhatsApp
          </a>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-on-surface-variant">
          The link opens the same card view participants use. Unpublished or
          unconsented cards only open for signed-in admins.
        </p>
      </div>

      <div
        aria-hidden
        className="pointer-events-none fixed left-[-12000px] top-0"
      >
        <div ref={exportRef} style={{ width: 1080 }}>
          <WrappedSlideCard
            slide={active}
            year={year}
            association={association}
            socialDirector={socialDirector}
            participantName={participantName}
          />
        </div>
      </div>
    </div>
  );
}
