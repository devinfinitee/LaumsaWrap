"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Globe2,
  LockKeyhole,
} from "lucide-react";
import type { WrappedSlide } from "@/types";
import { Button } from "@/components/ui/button";
import { cn, truncate } from "@/lib/utils/text";
import { SITE_CONFIG } from "@/lib/site-config";
import { recordWrapShareAction } from "@/lib/actions/wraps";

// Brand hexes are explicit so exported cards stay correct regardless of the
// app's Tailwind theme. Sampled from the LAUMSA emblem: blue ring, cream field,
// gold gear, red centre. Cards sit on ink with cream text; gold is decoration,
// and muted body text uses a light red tint so it stays legible on ink.
const BRAND = {
  blue: "#0365A8",
  red: "#C04030",
  redSoft: "#D9765F",
  gold: "#BC9E5D",
  ink: "#171310",
  inkSoft: "#2A241F",
  cream: "#FFFDF5",
  // Legacy keys kept so the rest of the file reads unchanged.
  burgundy: "#0365A8",
  rose: "#C04030",
  espresso: "#171310",
  espressoSoft: "#2A241F",
} as const;

const PALETTE = {
  background: BRAND.ink,
  foreground: BRAND.cream,
  accent: BRAND.gold,
  muted: BRAND.redSoft,
  divider: "rgba(188,158,93,0.55)",
} as const;

export type WrappedShareConfig = {
  wrapId: string;
  publicPath: string;
  canCopyLink: boolean;
  blockedReason?: string;
};

/** html-to-image can capture before images decode. Wait for every <img> first. */
export async function waitForImages(node: HTMLElement): Promise<void> {
  const images = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve) => {
          if (image.complete && image.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          image.addEventListener("load", done, { once: true });
          image.addEventListener("error", done, { once: true });
        }),
    ),
  );
}

export function WrappedDeck({
  slides,
  participantName,
  year,
  association,
  socialDirector,
  published = false,
  share,
}: {
  slides: WrappedSlide[];
  participantName: string;
  year: number;
  association: string;
  socialDirector: string;
  published?: boolean;
  share?: WrappedShareConfig;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const exportRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState<number | "all" | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const onScroll = () => {
      const children = Array.from(scroller.children) as HTMLElement[];
      if (children.length === 0) return;
      const center = scroller.scrollLeft + scroller.clientWidth / 2;
      let nearest = 0;
      let distance = Number.POSITIVE_INFINITY;
      children.forEach((child, childIndex) => {
        const childCenter = child.offsetLeft + child.clientWidth / 2;
        const next = Math.abs(childCenter - center);
        if (next < distance) {
          distance = next;
          nearest = childIndex;
        }
      });
      setIndex(nearest);
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);

  function scrollTo(nextIndex: number) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const clamped = Math.max(0, Math.min(slides.length - 1, nextIndex));
    const children = scroller.children[clamped] as HTMLElement | undefined;
    if (!children) return;
    scroller.scrollTo({
      left: children.offsetLeft - (scroller.clientWidth - children.clientWidth) / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  async function downloadSlide(slideIndex: number) {
    const node = exportRefs.current[slideIndex];
    if (!node) return;
    setBusy(slideIndex);
    try {
      await document.fonts.ready;
      await waitForImages(node);
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(node, {
        width: 1080,
        height: 1920,
        pixelRatio: 1,
        cacheBust: true,
        backgroundColor: slideBackground(slides[slideIndex]!),
      });
      const anchor = document.createElement("a");
      anchor.href = dataUrl;
      anchor.download = `friendship-wrapped-${year}-${slideIndex + 1}.png`;
      anchor.click();
    } catch (error) {
      console.error("Card export failed", error);
    } finally {
      setBusy(null);
    }
  }

  async function downloadAll() {
    setBusy("all");
    for (let slideIndex = 0; slideIndex < slides.length; slideIndex += 1) {
      const node = exportRefs.current[slideIndex];
      if (!node) continue;
      try {
        await document.fonts.ready;
      await waitForImages(node);
        const { toPng } = await import("html-to-image");
        const dataUrl = await toPng(node, {
          width: 1080,
          height: 1920,
          pixelRatio: 1,
          cacheBust: true,
          backgroundColor: slideBackground(slides[slideIndex]!),
        });
        const anchor = document.createElement("a");
        anchor.href = dataUrl;
        anchor.download = `friendship-wrapped-${year}-${slideIndex + 1}.png`;
        anchor.click();
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      } catch (error) {
        console.error("Card export failed", error);
      }
    }
    setBusy(null);
  }

  const active = slides[index];

  async function copyShareLink() {
    if (!share) return;
    setShareError(null);
    setShareMessage(null);
    const result = await recordWrapShareAction({
      wrapId: share.wrapId,
      channel: "copy",
    });
    if (!result.ok) {
      setShareError(result.error.message);
      return;
    }
    try {
      await navigator.clipboard.writeText(
        new URL(result.data.path, window.location.origin).toString(),
      );
      setShareMessage("Public link copied. Paste it into your chat or post.");
    } catch {
      setShareError(
        "The link could not be copied. Open the published card and copy its address.",
      );
    }
  }

  async function shareDownload() {
    if (!share) return;
    setShareError(null);
    setShareMessage(null);
    await downloadAll();
    const result = await recordWrapShareAction({
      wrapId: share.wrapId,
      channel: "download",
    });
    if (!result.ok) {
      setShareError(result.error.message);
      return;
    }
    setShareMessage("PNG downloaded and the share was logged.");
  }

  return (
    <div>
      {share ? (
        <div className="mb-4 rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
            Share this card
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => void copyShareLink()}
              disabled={!share.canCopyLink}
              title={
                share.canCopyLink
                  ? undefined
                  : share.blockedReason ?? "Sharing is blocked"
              }
            >
              <Copy className="size-3.5" aria-hidden />
              Copy public link
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void shareDownload()}
              disabled={busy !== null}
            >
              <Download className="size-3.5" aria-hidden />
              {busy === "all" ? "Downloading…" : "Download PNG"}
            </Button>
          </div>
          {!share.canCopyLink && share.blockedReason ? (
            <p className="mt-2 text-[11.5px] leading-relaxed text-on-surface-variant">
              {share.blockedReason}
            </p>
          ) : null}
          {shareError ? (
            <p role="alert" className="mt-2 text-[11.5px] font-medium text-on-error-container">
              {shareError}
            </p>
          ) : null}
          {shareMessage ? (
            <p className="mt-2 text-[11.5px] font-medium text-primary">
              {shareMessage}
            </p>
          ) : null}
        </div>
      ) : null}

      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))` }}
        role="tablist"
        aria-label="Wrapped slides"
      >
        {slides.map((slide, slideIndex) => (
          <button
            key={`${slide.kind}-${slideIndex}`}
            type="button"
            role="tab"
            aria-selected={slideIndex === index}
            aria-label={`Go to slide ${slideIndex + 1}: ${slideName(slide)}`}
            onClick={() => scrollTo(slideIndex)}
            className={cn(
              "h-1.5 rounded-full transition-colors",
              slideIndex === index
                ? "bg-primary"
                : slideIndex < index
                  ? "bg-primary/40"
                  : "bg-surface-container-highest",
            )}
          />
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-on-surface-variant">
          <span className="tabular-nums">
            Slide {index + 1} of {slides.length}
          </span>
          <span aria-hidden className="mx-1.5 text-on-surface-variant/50">
            ·
          </span>
          <span className="text-primary">
            {active ? slideName(active) : "Cover"}
          </span>
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-2.5 py-1 text-on-secondary-container">
          {published ? (
            <Globe2 className="size-3" aria-hidden />
          ) : (
            <LockKeyhole className="size-3" aria-hidden />
          )}
          <span className="font-mono text-[10px] uppercase tracking-[0.08em]">
            {published ? "Public" : "Private"}
          </span>
        </span>
      </div>

      <div
        ref={scrollerRef}
        className="deck mt-4 flex snap-x gap-4 overflow-x-auto pb-4"
        aria-label="Your Wrapped cards"
      >
        {slides.map((slide, slideIndex) => (
          <div
            key={`${slide.kind}-${slideIndex}`}
            className="w-[82%] shrink-0 snap-center sm:w-[320px]"
          >
            <WrappedSlidePreview
              slide={slide}
              year={year}
              association={association}
              socialDirector={socialDirector}
              participantName={participantName}
            />
            <div className="mt-3 flex items-center justify-between px-1">
              <p className="text-[11px] text-on-surface-variant">
                {slideName(slide)} · {slideIndex + 1} of {slides.length}
              </p>
              <button
                type="button"
                onClick={() => void downloadSlide(slideIndex)}
                disabled={busy !== null}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline disabled:opacity-50"
              >
                <Download className="size-3.5" aria-hidden />
                {busy === slideIndex ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          onClick={() => scrollTo(index - 1)}
          disabled={index === 0}
        >
          <ChevronLeft className="size-4" aria-hidden />
          Previous
        </Button>
        <Button
          variant="secondary"
          onClick={() => scrollTo(index + 1)}
          disabled={index === slides.length - 1}
        >
          Next slide
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>

      <div className="mt-3 flex flex-col gap-3">
        <Button
          onClick={() => void downloadSlide(index)}
          disabled={busy !== null}
        >
          <Download className="size-4" aria-hidden />
          {busy === index ? "Saving…" : "Save this card"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void downloadAll()}
          disabled={busy !== null}
        >
          <Download className="size-4" aria-hidden />
          {busy === "all" ? "Saving all…" : `Save all ${slides.length} cards`}
        </Button>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-on-surface-variant">
        Cards export at 1080 × 1920, the size of a story. Share the image, not
        this page link. Your browser may ask permission for multiple downloads.
      </p>

      <div
        aria-hidden
        className="pointer-events-none fixed left-[-12000px] top-0"
      >
        {slides.map((slide, slideIndex) => (
          <div
            key={`export-${slideIndex}`}
            ref={(node) => {
              exportRefs.current[slideIndex] = node;
            }}
          >
            <WrappedSlideCard
              slide={slide}
              year={year}
              association={association}
              socialDirector={socialDirector}
              participantName={participantName}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WrappedSlidePreview({
  slide,
  year,
  association = "",
  socialDirector = "",
  participantName = "",
}: {
  slide: WrappedSlide;
  year: number;
  association?: string;
  socialDirector?: string;
  participantName?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => setScale(element.clientWidth / 1080);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden rounded-xl border border-espresso-soft shadow-[0_24px_60px_-30px_rgba(41,29,28,0.55)]"
      style={{ aspectRatio: "9 / 16", background: slideBackground(slide) }}
    >
      <div
        style={{
          width: 1080,
          height: 1920,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <WrappedSlideCard
          slide={slide}
          year={year}
          association={association}
          socialDirector={socialDirector}
          participantName={participantName}
          bare
        />
      </div>
    </div>
  );
}

export function WrappedSlideCard({
  slide,
  year,
  association,
  socialDirector,
  participantName,
  bare = false,
}: {
  slide: WrappedSlide;
  year: number;
  association: string;
  socialDirector: string;
  participantName: string;
  bare?: boolean;
}) {
  const palette = PALETTE;

  const body = (() => {
    if (slide.kind === "cover") {
      return (
        <>
          <div>
            <p
              style={{
                fontSize: 26,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: palette.accent,
              }}
            >
              {slide.association || association} · {slide.year || year}
            </p>
          </div>

          <div>
            <p
              style={{
                fontSize: 30,
                letterSpacing: "0.24em",
                textTransform: "uppercase",
                color: palette.muted,
              }}
            >
              Friendship Wrapped
            </p>
            <p
              className="font-display"
              style={{
                fontSize: 260,
                lineHeight: 0.82,
                letterSpacing: "-0.06em",
                marginTop: 16,
              }}
            >
              {slide.year || year}
            </p>
            <p
              className="font-display"
              style={{
                fontSize: 56,
                fontStyle: "italic",
                lineHeight: 1.05,
                marginTop: 24,
                color: palette.accent,
              }}
            >
              your year, in people
            </p>
          </div>

          <div>
            <div
              style={{
                height: 2,
                width: 120,
                background: palette.accent,
                opacity: 0.7,
                marginBottom: 22,
              }}
            />
            <p style={{ fontSize: 36, fontWeight: 500 }}>
              Made for {firstNameOf(slide.name)}
            </p>
            <p style={{ fontSize: 23, color: palette.muted, marginTop: 8 }}>
              {slide.socialDirector || socialDirector}
            </p>
          </div>
        </>
      );
    }

    if (slide.kind === "award") {
      const name = slide.recipientName;
      const nameSize = name.length > 30 ? 52 : name.length > 22 ? 64 : name.length > 15 ? 78 : 92;
      const note = slide.note?.trim() ?? "";
      const noteSize = note.length > 240 ? 27 : note.length > 170 ? 30 : note.length > 90 ? 33 : 37;

      return (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 24,
            textAlign: "center",
          }}
        >
          <div style={{ width: "100%" }}>
            <p
              style={{
                fontSize: 27,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: palette.muted,
              }}
            >
              {slide.label}
            </p>
            <div
              style={{
                height: 2,
                width: 120,
                background: palette.accent,
                margin: "20px auto 0",
              }}
            />
          </div>

          <p
            className="font-display"
            style={{
              width: "100%",
              fontSize: nameSize,
              lineHeight: 1.02,
              letterSpacing: "-0.03em",
              overflowWrap: "anywhere",
            }}
          >
            {name}
          </p>

          {slide.photoSrc ? (
            <div
              style={{
                width: 520,
                height: 520,
                borderRadius: "50%",
                overflow: "hidden",
                flexShrink: 0,
                boxShadow: `0 0 0 6px ${BRAND.cream}, 0 0 0 10px ${palette.accent}`,
                background: BRAND.espressoSoft,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.photoSrc}
                alt={`${name}, nominated for ${slide.label}`}
                crossOrigin="anonymous"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "center",
                  display: "block",
                }}
              />
            </div>
          ) : (
            <div
              aria-hidden
              style={{
                width: 520,
                height: 520,
                borderRadius: "50%",
                flexShrink: 0,
                boxShadow: `0 0 0 6px ${BRAND.cream}, 0 0 0 10px ${palette.accent}`,
                background: `linear-gradient(145deg, ${BRAND.burgundy}, ${BRAND.espressoSoft})`,
                display: "grid",
                placeItems: "center",
                color: palette.foreground,
                fontSize: 150,
                fontFamily: "var(--font-display)",
              }}
            >
              {initialsOf(name)}
            </div>
          )}

          {note ? (
            <p
              className="font-display"
              style={{
                width: "100%",
                fontSize: noteSize,
                fontStyle: "italic",
                lineHeight: 1.34,
                color: palette.muted,
                overflowWrap: "anywhere",
              }}
            >
              &ldquo;{note}&rdquo;
            </p>
          ) : null}
        </div>
      );
    }

    if (slide.kind === "photos") {
      const list = slide.photos.slice(0, 3);
      // Circles stay large. One photo is over half the card width; two stack
      // vertically so both keep that size; three sit two-up with the third
      // centred, which is the biggest size that still fits the card.
      const size = list.length === 1 ? 600 : list.length === 2 ? 520 : 440;
      const stacked = list.length <= 2;

      return (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexWrap: "wrap",
            flexDirection: stacked ? "column" : "row",
            justifyContent: "center",
            alignItems: "center",
            alignContent: "center",
            gap: stacked ? 22 : 20,
            width: "100%",
          }}
        >
          {list.map((photo, photoIndex) => (
            <figure
              key={photoIndex}
              style={{
                margin: 0,
                width: size,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: size,
                  height: size,
                  borderRadius: "50%",
                  overflow: "hidden",
                  boxShadow: `0 0 0 5px ${BRAND.cream}, 0 0 0 9px ${BRAND.gold}`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.src}
                  alt=""
                  crossOrigin="anonymous"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              </div>
              {photo.caption ? (
                <figcaption
                  className="font-display"
                  style={{
                    marginTop: 14,
                    textAlign: "center",
                    fontSize: 24,
                    lineHeight: 1.3,
                    fontStyle: "italic",
                    color: palette.foreground,
                    overflowWrap: "anywhere",
                  }}
                >
                  {photo.caption}
                </figcaption>
              ) : null}
            </figure>
          ))}
        </div>
      );
    }

    if (slide.kind === "appreciation") {
      return (
        <>
          <div>
            <p
              style={{
                fontSize: 24,
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: palette.accent,
              }}
            >
              Someone wrote this about you
            </p>
          </div>

          <div>
            <p
              className="font-display"
              style={{
                fontSize: 160,
                lineHeight: 0.6,
                color: palette.accent,
                opacity: 0.7,
              }}
            >
              &ldquo;
            </p>
            <p
              className="font-display"
              style={{
                fontSize: 48,
                lineHeight: 1.28,
                marginTop: 24,
                display: "-webkit-box",
                WebkitLineClamp: 8,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {truncate(slide.body, 260)}
            </p>
            <p
              style={{
                fontSize: 28,
                marginTop: 32,
                color: palette.muted,
              }}
            >
              {slide.from ? `From ${slide.from}` : "From someone who meant it"}
            </p>
          </div>

          <div
            style={{
              fontSize: 22,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: palette.muted,
            }}
          >
            Friendship Wrapped {year} · {association}
          </div>
        </>
      );
    }

    return (
      <>
        <div>
          <p
            style={{
              fontSize: 24,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
              color: palette.accent,
            }}
          >
            {association} · {year}
          </p>
        </div>

        <div>
          <p
            className="font-display"
            style={{
              fontSize: 84,
              lineHeight: 1.02,
              letterSpacing: "-0.03em",
            }}
          >
            More people should hear they mattered.
          </p>
          <p
            className="font-display"
            style={{
              fontSize: 38,
              fontStyle: "italic",
              color: palette.accent,
              marginTop: 26,
            }}
          >
            That was the whole point.
          </p>
        </div>

        <div>
          <div
            style={{
              height: 2,
              width: 120,
              background: palette.accent,
              opacity: 0.7,
              marginBottom: 22,
            }}
          />
          <p style={{ fontSize: 24, color: palette.muted }}>
            {participantName ? `For ${firstNameOf(participantName)} · ` : ""}
            {socialDirector || ""}
          </p>
        </div>
      </>
    );
  })();

  return (
    <div
      style={{
        position: "relative",
        width: bare ? 1080 : "100%",
        height: 1920,
        background: palette.background,
        color: palette.foreground,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "relative",
          zIndex: 1,
          height: "100%",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          aria-hidden
          style={{
            position: "relative",
            height: 150,
            flexShrink: 0,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: -60,
              top: -70,
              height: 220,
              width: 560,
              background: BRAND.burgundy,
              transform: "rotate(-10deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 0,
              top: -40,
              height: 180,
              width: 440,
              background: BRAND.rose,
              transform: "rotate(10deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: "33%",
              top: 20,
              height: 70,
              width: 320,
              background: BRAND.gold,
              transform: "rotate(-6deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 40,
              background: palette.background,
            }}
          />
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 24,
            padding: "52px 80px 180px",
          }}
        >
          {body}
        </div>

        <div style={{ flexShrink: 0 }}>
          <div style={{ display: "flex", height: 16 }} aria-hidden>
            <div style={{ width: "33.33%", background: BRAND.burgundy }} />
            <div style={{ width: "33.33%", background: BRAND.rose }} />
            <div style={{ width: "33.33%", background: BRAND.gold }} />
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 24,
              padding: "24px 80px",
              fontSize: 21,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: palette.muted,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={SITE_CONFIG.brand.logo}
                alt=""
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
              <span>Friendship Wrapped {year}</span>
            </span>
            <span style={{ color: palette.accent }}>
              {association || SITE_CONFIG.association}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function slideBackground(_slide: WrappedSlide): string {
  return BRAND.espresso;
}

export function slideName(slide: WrappedSlide): string {
  if (slide.kind === "cover") return "Cover";
  if (slide.kind === "closing") return "Closing";
  if (slide.kind === "appreciation") return "Appreciation";
  if (slide.kind === "photos") return "Photos";
  return slide.label;
}

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
