"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Globe2,
  LockKeyhole,
  MessageCircle,
  Share2,
} from "lucide-react";
import type { WrappedSlide } from "@/types";
import { Button, buttonStyles } from "@/components/ui/button";
import { cn, truncate } from "@/lib/utils/text";
import { SITE_CONFIG } from "@/lib/site-config";
import {
  recordParticipantShareAction,
  recordWrapShareAction,
} from "@/lib/actions/wraps";
import {
  clampSlideIndex,
  detectScrollSnapSupport,
  isWebpSource,
  nearestCenterIndex,
  shouldLoadSlideImage,
} from "@/lib/wrapped/carousel";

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

export type ParticipantShareConfig = {
  token: string;
  /** Path to the participant's private card page, e.g. `/wrapped/<token>`. */
  path: string;
};

const webpConversionCache = new Map<string, Promise<string>>();
const MAX_CONVERSION_CACHE = 24;

function convertWebpToJpeg(src: string): Promise<string> {
  const cached = webpConversionCache.get(src);
  if (cached) return cached;
  const request = fetch("/api/images/webp-to-jpeg", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      src.startsWith("data:") ? { dataUrl: src } : { url: src },
    ),
  })
    .then(async (response) => {
      if (!response.ok) throw new Error("WebP conversion failed");
      const payload = (await response.json()) as { dataUrl?: unknown };
      if (typeof payload.dataUrl !== "string") {
        throw new Error("WebP conversion returned no image");
      }
      return payload.dataUrl;
    })
    .catch((error) => {
      webpConversionCache.delete(src);
      throw error;
    });
  if (webpConversionCache.size >= MAX_CONVERSION_CACHE) {
    const oldest = webpConversionCache.keys().next().value;
    if (oldest) webpConversionCache.delete(oldest);
  }
  webpConversionCache.set(src, request);
  return request;
}

function decodeImageSource(source: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    if (!/^data:/i.test(source)) image.crossOrigin = "anonymous";
    image.onload = () => {
      if (typeof image.decode === "function") {
        image.decode().then(
          () => resolve(),
          () => {
            if (image.naturalWidth > 0) resolve();
            else reject(new Error("Image decode failed"));
          },
        );
        return;
      }
      resolve();
    };
    image.onerror = () => reject(new Error("Image load failed"));
    image.src = source;
  });
}

type WrappedImageStatus = "idle" | "loading" | "ready" | "error";

/**
 * Image used inside Wrapped cards. It decodes the bitmap before showing it,
 * keeps explicit dimensions, shows a placeholder while loading and a fallback
 * on failure. WebP images that fail to decode are converted to JPEG by the
 * server so older iOS/Android browsers still show the card.
 */
type WrappedImageState = {
  key: string;
  status: WrappedImageStatus;
  resolvedSrc: string | null;
};

function wrappedImageKey(src: string, active: boolean): string {
  return `${active ? "1" : "0"}|${src}`;
}

export function WrappedImage({
  src,
  alt,
  width,
  height,
  active = true,
  loading = "lazy",
  placeholder = null,
  fallback = null,
  background = BRAND.espressoSoft,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  active?: boolean;
  loading?: "eager" | "lazy";
  placeholder?: ReactNode;
  fallback?: ReactNode;
  background?: string;
}) {
  const key = wrappedImageKey(src, active);
  const [stored, setStored] = useState<WrappedImageState>(() => ({
    key,
    status: active && src ? "loading" : "idle",
    resolvedSrc: null,
  }));

  useEffect(() => {
    if (!active || !src) {
      setStored({ key, status: "idle", resolvedSrc: null });
      return;
    }
    let cancelled = false;
    setStored({ key, status: "loading", resolvedSrc: null });

    async function load(source: string, allowConversion: boolean) {
      try {
        await decodeImageSource(source);
        if (cancelled) return;
        setStored({ key, status: "ready", resolvedSrc: source });
        return;
      } catch {
        if (cancelled) return;
      }
      if (allowConversion && isWebpSource(source)) {
        try {
          const converted = await convertWebpToJpeg(source);
          if (cancelled) return;
          await load(converted, false);
        } catch {
          if (!cancelled) {
            setStored({ key, status: "error", resolvedSrc: null });
          }
        }
        return;
      }
      if (!cancelled) {
        setStored({ key, status: "error", resolvedSrc: null });
      }
    }

    void load(src, true);
    return () => {
      cancelled = true;
    };
  }, [key, src, active]);

  // If `src` or `active` changed since the stored result, treat the new source
  // as loading immediately so a stale image never flashes in the export node.
  const current: WrappedImageState =
    stored.key === key
      ? stored
      : {
          key,
          status: active && src ? "loading" : "idle",
          resolvedSrc: null,
        };
  const { status, resolvedSrc: readySrc } = current;

  const showImage = status === "ready" && Boolean(readySrc);
  const decorative = alt.trim().length === 0;

  return (
    <span
      data-wrapped-image-state={status}
      style={{
        position: "relative",
        display: "block",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: showImage ? "transparent" : background,
      }}
    >
      {!showImage ? (
        <span
          aria-hidden={decorative || status !== "error" ? true : undefined}
          role={!decorative && status === "error" ? "img" : undefined}
          aria-label={
            !decorative && status === "error"
              ? `${alt} could not be shown`
              : undefined
          }
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
          }}
        >
          {status === "error" ? fallback : placeholder}
        </span>
      ) : null}
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={readySrc ?? undefined}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          crossOrigin={
            readySrc && !/^data:/i.test(readySrc) ? "anonymous" : undefined
          }
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            display: "block",
          }}
        />
      ) : null}
    </span>
  );
}

async function copyTextToClipboard(text: string): Promise<void> {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === "function"
  ) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    textarea.remove();
  }
  if (!copied) throw new Error("Copy failed");
}

function triggerDownload(dataUrl: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/**
 * html-to-image can capture before images decode. Wait for WrappedImage
 * wrappers to settle and for every rendered <img> to finish loading.
 */
export async function waitForImages(node: HTMLElement): Promise<void> {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    const wrappers = Array.from(
      node.querySelectorAll<HTMLElement>("[data-wrapped-image-state]"),
    );
    const loadingWrapper = wrappers.some(
      (wrapper) => wrapper.dataset.wrappedImageState === "loading",
    );
    if (!loadingWrapper) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const images = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (image) =>
        new Promise<void>((resolve) => {
          if (image.complete && image.naturalWidth > 0) {
            resolve();
            return;
          }
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          image.addEventListener("load", done, { once: true });
          image.addEventListener("error", done, { once: true });
          setTimeout(done, 5000);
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
  participantShare,
}: {
  slides: WrappedSlide[];
  participantName: string;
  year: number;
  association: string;
  socialDirector: string;
  published?: boolean;
  share?: WrappedShareConfig;
  participantShare?: ParticipantShareConfig;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const frameRefs = useRef<Array<HTMLDivElement | null>>([]);
  const exportRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [stacked, setStacked] = useState(false);
  const [busy, setBusy] = useState<number | "all" | "share" | null>(null);
  const [exportIndex, setExportIndex] = useState(0);
  const [origin, setOrigin] = useState("");
  const [supportsFileShare, setSupportsFileShare] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [participantError, setParticipantError] = useState<string | null>(null);
  const [participantMessage, setParticipantMessage] = useState<string | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const supports =
      typeof CSS !== "undefined" && typeof CSS.supports === "function"
        ? (property: string, value: string) => CSS.supports(property, value)
        : undefined;
    const style =
      typeof document !== "undefined"
        ? document.documentElement.style
        : undefined;
    setStacked(!detectScrollSnapSupport(supports, style));
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!participantShare) {
      setSupportsFileShare(false);
      return;
    }
    try {
      const probe = new File([new Uint8Array([137, 80, 78, 71])], "probe.png", {
        type: "image/png",
      });
      const canShareFiles =
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [probe] });
      setSupportsFileShare(Boolean(canShareFiles));
    } catch {
      setSupportsFileShare(false);
    }
  }, [participantShare]);

  // Keep a CSS viewport unit in sync for browsers where vh/dvh is unreliable
  // inside in-app browsers. The card frame uses this to stay fully visible.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => {
      const viewport = window.visualViewport;
      const height = viewport ? viewport.height : window.innerHeight;
      if (height > 0) {
        root.style.setProperty("--wrapped-vh", `${height * 0.01}px`);
      }
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      viewport?.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    setIndex((current) => clampSlideIndex(current, slides.length));
    setExportIndex((current) => clampSlideIndex(current, slides.length));
  }, [slides.length]);

  useEffect(() => {
    if (stacked) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const children = Array.from(scroller.children) as HTMLElement[];
      if (children.length === 0) return;
      const centers = children.map(
        (child) => child.offsetLeft + child.clientWidth / 2,
      );
      const center = scroller.scrollLeft + scroller.clientWidth / 2;
      setIndex(nearestCenterIndex(centers, center));
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [stacked, slides.length]);

  useEffect(() => {
    if (!stacked || typeof IntersectionObserver === "undefined") return;
    const frames = frameRefs.current.filter(
      (node): node is HTMLDivElement => Boolean(node),
    );
    if (frames.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const value = Number(
            (entry.target as HTMLElement).dataset.slideIndex ?? "",
          );
          if (Number.isFinite(value)) setIndex(value);
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );
    frames.forEach((frame) => observer.observe(frame));
    return () => observer.disconnect();
  }, [stacked, slides.length]);

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function scrollTo(nextIndex: number) {
    const clamped = clampSlideIndex(nextIndex, slides.length);
    setIndex(clamped);
    if (stacked) {
      const frame = frameRefs.current[clamped];
      if (frame && typeof frame.scrollIntoView === "function") {
        frame.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "center",
        });
      }
      return;
    }
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const child = scroller.children[clamped] as HTMLElement | undefined;
    if (!child) return;
    const left = Math.max(
      0,
      child.offsetLeft - (scroller.clientWidth - child.clientWidth) / 2,
    );
    const behavior = prefersReducedMotion() ? "auto" : "smooth";
    if (typeof scroller.scrollTo === "function") {
      scroller.scrollTo({ left, behavior });
    } else {
      scroller.scrollLeft = left;
    }
  }

  async function renderSlidePng(slideIndex: number): Promise<string> {
    flushSync(() => setExportIndex(slideIndex));
    const node = exportRef.current;
    if (!node) throw new Error("Export stage missing");
    try {
      await document.fonts.ready;
    } catch {
      // Font loading API is optional.
    }
    await waitForImages(node);
    const { toPng } = await import("html-to-image");
    return toPng(node, {
      width: 1080,
      height: 1920,
      pixelRatio: 1,
      cacheBust: true,
      backgroundColor: slideBackground(slides[slideIndex]!),
    });
  }

  async function downloadSlide(slideIndex: number) {
    setActionError(null);
    setBusy(slideIndex);
    try {
      const dataUrl = await renderSlidePng(slideIndex);
      triggerDownload(
        dataUrl,
        `friendship-wrapped-${year}-${slideIndex + 1}.png`,
      );
    } catch (error) {
      console.error("Card export failed", error);
      setActionError("The image could not be saved. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function downloadAll() {
    setActionError(null);
    setBusy("all");
    try {
      for (let slideIndex = 0; slideIndex < slides.length; slideIndex += 1) {
        const dataUrl = await renderSlidePng(slideIndex);
        triggerDownload(
          dataUrl,
          `friendship-wrapped-${year}-${slideIndex + 1}.png`,
        );
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
    } catch (error) {
      console.error("Card export failed", error);
      setActionError(
        "Some cards could not be saved. Try Save this card again.",
      );
    } finally {
      setBusy(null);
    }
  }

  function personalShareUrl(): string {
    if (!participantShare) return "";
    try {
      return new URL(participantShare.path, window.location.origin).toString();
    } catch {
      return participantShare.path;
    }
  }

  const displayedShareUrl =
    participantShare && origin ? `${origin}${participantShare.path}` : "";
  const whatsappHref = displayedShareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `${participantName}'s Friendship Wrapped ${year}: ${displayedShareUrl}`,
      )}`
    : undefined;

  async function shareActiveCard() {
    if (!participantShare) return;
    setParticipantError(null);
    setParticipantMessage(null);
    setActionError(null);
    setBusy("share");
    try {
      const dataUrl = await renderSlidePng(index);
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const file = new File(
        [blob],
        `friendship-wrapped-${year}-${index + 1}.png`,
        { type: "image/png" },
      );
      const canShareFiles =
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] });
      if (!canShareFiles) {
        setParticipantMessage(
          "Image sharing is not available in this browser. Use Send on WhatsApp or Copy private link below.",
        );
        return;
      }
      try {
        await navigator.share({
          files: [file],
          title: `Friendship Wrapped ${year}`,
          text: `${participantName}'s Friendship Wrapped ${year}: ${personalShareUrl()}`,
        });
      } catch (shareFailure) {
        if ((shareFailure as Error).name === "AbortError") return;
        setParticipantMessage(
          "The share sheet could not open. Use Send on WhatsApp or Copy private link below.",
        );
        return;
      }
      const result = await recordParticipantShareAction({
        token: participantShare.token,
        channel: "web_share",
        slide: index,
      });
      if (!result.ok) {
        setParticipantError(result.error.message);
        return;
      }
      setParticipantMessage("Card shared.");
    } catch (error) {
      console.error("Card share failed", error);
      setParticipantError(
        "The image could not be prepared for sharing. Try Save this card instead.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function copyParticipantLink() {
    if (!participantShare) return;
    setParticipantError(null);
    setParticipantMessage(null);
    try {
      await copyTextToClipboard(personalShareUrl());
    } catch {
      setParticipantError(
        "The link could not be copied. Select the address and copy it instead.",
      );
      return;
    }
    const result = await recordParticipantShareAction({
      token: participantShare.token,
      channel: "copy_link",
    });
    if (!result.ok) {
      setParticipantError(result.error.message);
      return;
    }
    setParticipantMessage(
      "Private link copied. Only people you send it to can open it.",
    );
  }

  function logWhatsAppShare() {
    if (!participantShare) return;
    void recordParticipantShareAction({
      token: participantShare.token,
      channel: "whatsapp",
    }).then((result) => {
      if (!result.ok) setParticipantError(result.error.message);
    });
  }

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

  if (slides.length === 0) {
    return (
      <p className="text-[12.5px] text-on-surface-variant">
        This Wrapped card has no slides yet.
      </p>
    );
  }

  const active = slides[index] ?? slides[0]!;

  return (
    <div ref={rootRef}>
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
            <p
              role="alert"
              className="mt-2 text-[11.5px] font-medium text-on-error-container"
            >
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
        style={{
          gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))`,
        }}
        role="tablist"
        aria-label="Wrapped slides"
      >
        {slides.map((slide, slideIndex) => (
          <button
            key={`tab-${slide.kind}-${slideIndex}`}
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

      {stacked ? (
        <div className="mt-4 grid gap-6" aria-label="Your Wrapped cards">
          {slides.map((slide, slideIndex) => {
            const near =
              typeof IntersectionObserver === "undefined" ||
              shouldLoadSlideImage(index, slideIndex);
            return (
              <div
                key={`${slide.kind}-${slideIndex}`}
                ref={(node) => {
                  frameRefs.current[slideIndex] = node;
                }}
                data-slide-index={slideIndex}
                className="mx-auto w-full max-w-[320px]"
              >
                <WrappedSlidePreview
                  slide={slide}
                  year={year}
                  association={association}
                  socialDirector={socialDirector}
                  participantName={participantName}
                  loadImages={near}
                  eager={slideIndex === index}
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
            );
          })}
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className="deck mt-4 flex snap-x gap-4 overflow-x-auto pb-4"
          aria-label="Your Wrapped cards"
        >
          {slides.map((slide, slideIndex) => {
            const near = shouldLoadSlideImage(index, slideIndex);
            return (
              <div
                key={`${slide.kind}-${slideIndex}`}
                ref={(node) => {
                  frameRefs.current[slideIndex] = node;
                }}
                data-slide-index={slideIndex}
                className="wrapped-slide-frame shrink-0 snap-center"
              >
                <WrappedSlidePreview
                  slide={slide}
                  year={year}
                  association={association}
                  socialDirector={socialDirector}
                  participantName={participantName}
                  loadImages={near}
                  eager={slideIndex === index}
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
            );
          })}
        </div>
      )}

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

      <div
        className={cn(
          "mt-3 grid gap-3",
          participantShare && supportsFileShare ? "sm:grid-cols-2" : "",
        )}
      >
        <Button
          variant={participantShare && supportsFileShare ? "secondary" : "primary"}
          onClick={() => void downloadSlide(index)}
          disabled={busy !== null}
        >
          <Download className="size-4" aria-hidden />
          {busy === index ? "Saving…" : "Save this card"}
        </Button>
        {participantShare && supportsFileShare ? (
          <Button
            onClick={() => void shareActiveCard()}
            disabled={busy !== null}
          >
            <Share2 className="size-4" aria-hidden />
            {busy === "share" ? "Preparing…" : "Share this card"}
          </Button>
        ) : null}
        <Button
          variant="secondary"
          onClick={() => void downloadAll()}
          disabled={busy !== null}
          className={
            participantShare && supportsFileShare ? "sm:col-span-2" : undefined
          }
        >
          <Download className="size-4" aria-hidden />
          {busy === "all" ? "Saving all…" : `Save all ${slides.length} cards`}
        </Button>
      </div>

      {actionError ? (
        <p
          role="alert"
          className="mt-2 text-[11.5px] font-medium text-on-error-container"
        >
          {actionError}
        </p>
      ) : null}

      <p className="mt-3 text-[11px] leading-relaxed text-on-surface-variant">
        Cards export at 1080 × 1920, the size of a story. Sharing a card sends
        the image; sharing your link opens these cards. Your browser may ask
        permission for multiple downloads.
      </p>

      {participantShare ? (
        <div className="mt-3 rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-variant">
            Share your link
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={logWhatsAppShare}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                <MessageCircle className="size-3.5" aria-hidden />
                Send on WhatsApp
              </a>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void copyParticipantLink()}
            >
              <Copy className="size-3.5" aria-hidden />
              Copy private link
            </Button>
          </div>
          {!supportsFileShare ? (
            <p className="mt-2 text-[11.5px] leading-relaxed text-on-surface-variant">
              Image sharing is not available in this browser, so use WhatsApp or
              copy your private link to share this card.
            </p>
          ) : null}
          <p className="mt-2 text-[11.5px] leading-relaxed text-on-surface-variant">
            This link is private and shared only with the people you choose.
            Only the cards on this page open. Your matric number, email and
            notes you kept off your cards are never included.
          </p>
          {participantError ? (
            <p
              role="alert"
              className="mt-2 text-[11.5px] font-medium text-on-error-container"
            >
              {participantError}
            </p>
          ) : null}
          {participantMessage ? (
            <p
              role="status"
              className="mt-2 text-[11.5px] font-medium text-primary"
            >
              {participantMessage}
            </p>
          ) : null}
        </div>
      ) : null}

      <div
        aria-hidden
        className="pointer-events-none fixed left-[-12000px] top-0"
      >
        <div
          key={`export-${exportIndex}`}
          ref={exportRef}
          style={{ width: 1080 }}
        >
          <WrappedSlideCard
            slide={slides[exportIndex] ?? slides[0]!}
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

export function WrappedSlidePreview({
  slide,
  year,
  association = "",
  socialDirector = "",
  participantName = "",
  loadImages = true,
  eager = true,
}: {
  slide: WrappedSlide;
  year: number;
  association?: string;
  socialDirector?: string;
  participantName?: string;
  loadImages?: boolean;
  eager?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const update = () => {
      const width = element.clientWidth;
      if (width > 0) setScale(width / 1080);
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden rounded-xl border border-espresso-soft shadow-[0_1px_4px_rgba(0,0,0,0.14)]"
      style={{ background: slideBackground(slide) }}
    >
      <div aria-hidden style={{ paddingBottom: "177.77778%" }} />
      <div className="absolute inset-0 overflow-hidden">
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
            loadImages={loadImages}
            imageLoading={eager ? "eager" : "lazy"}
          />
        </div>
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
  loadImages = true,
  imageLoading = "eager",
}: {
  slide: WrappedSlide;
  year: number;
  association: string;
  socialDirector: string;
  participantName: string;
  bare?: boolean;
  loadImages?: boolean;
  imageLoading?: "eager" | "lazy";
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
      const initials = (
        <span
          aria-hidden
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 150,
            lineHeight: 1,
            color: palette.foreground,
          }}
        >
          {initialsOf(name)}
        </span>
      );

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
              <WrappedImage
                src={slide.photoSrc}
                alt={`${name}, nominated for ${slide.label}`}
                width={520}
                height={520}
                active={loadImages}
                loading={imageLoading}
                background={`linear-gradient(145deg, ${BRAND.burgundy}, ${BRAND.espressoSoft})`}
                placeholder={initials}
                fallback={initials}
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
                <WrappedImage
                  src={photo.src}
                  alt={photo.caption ? `Wrapped photo: ${photo.caption}` : "Wrapped photo"}
                  width={size}
                  height={size}
                  active={loadImages}
                  loading={imageLoading}
                  fallback={
                    <span
                      style={{
                        padding: 24,
                        textAlign: "center",
                        fontFamily: "var(--font-sans, sans-serif)",
                        fontSize: 30,
                        lineHeight: 1.3,
                        color: palette.foreground,
                      }}
                    >
                      Photo unavailable
                    </span>
                  }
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
              <span
                style={{
                  display: "block",
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  overflow: "hidden",
                  flexShrink: 0,
                }}
              >
                <WrappedImage
                  src={SITE_CONFIG.brand.logo}
                  alt=""
                  width={34}
                  height={34}
                  active={loadImages}
                  loading={imageLoading}
                  background={BRAND.gold}
                  placeholder={
                    <span
                      style={{
                        display: "block",
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        background: BRAND.gold,
                      }}
                    />
                  }
                  fallback={
                    <span
                      style={{
                        display: "block",
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        background: BRAND.gold,
                      }}
                    />
                  }
                />
              </span>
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
