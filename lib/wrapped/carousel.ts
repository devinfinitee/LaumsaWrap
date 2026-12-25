/**
 * Pure helpers for the Wrapped deck. No React or DOM imports so the fallback
 * rules can be unit tested in Node.
 */

/** Load the visible slide plus its immediate neighbours only. */
export const ACTIVE_IMAGE_WINDOW = 1;

export function isWebpSource(src: string): boolean {
  if (!src) return false;
  return /^data:image\/webp[;,]/i.test(src) || /\.webp(?:$|[?#])/i.test(src);
}

export function shouldLoadSlideImage(
  activeIndex: number,
  slideIndex: number,
  windowSize: number = ACTIVE_IMAGE_WINDOW,
): boolean {
  return Math.abs(activeIndex - slideIndex) <= windowSize;
}

export function clampSlideIndex(index: number, slideCount: number): number {
  if (!Number.isFinite(slideCount) || slideCount <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(0, Math.round(index)), slideCount - 1);
}

export function nearestCenterIndex(centers: number[], target: number): number {
  if (centers.length === 0) return 0;
  let nearest = 0;
  let distance = Number.POSITIVE_INFINITY;
  centers.forEach((center, index) => {
    const next = Math.abs(center - target);
    if (next < distance) {
      distance = next;
      nearest = index;
    }
  });
  return nearest;
}

type StyleLike = Record<string, unknown> | CSSStyleDeclaration;

/**
 * Plain CSS scroll-snap detection. If neither the unprefixed nor webkit
 * property/supports check passes, the deck renders as a vertical stack.
 */
export function detectScrollSnapSupport(
  supports?: (property: string, value: string) => boolean,
  style?: StyleLike,
): boolean {
  try {
    if (style) {
      if (
        "scrollSnapType" in style ||
        "webkitScrollSnapType" in style ||
        "WebkitScrollSnapType" in style
      ) {
        return true;
      }
    }
    if (supports) {
      const probe = supports as (property: string, value: string) => boolean;
      if (probe("scroll-snap-type", "x mandatory")) return true;
      if (probe("-webkit-scroll-snap-type", "x mandatory")) return true;
    }
  } catch {
    return false;
  }
  return false;
}
