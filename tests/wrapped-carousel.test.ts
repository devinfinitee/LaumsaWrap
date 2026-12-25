import test from "node:test";
import assert from "node:assert/strict";
import {
  clampSlideIndex,
  detectScrollSnapSupport,
  isWebpSource,
  nearestCenterIndex,
  shouldLoadSlideImage,
} from "../lib/wrapped/carousel";

test("isWebpSource spots WebP data URLs and paths only", () => {
  assert.equal(isWebpSource("data:image/webp;base64,AAAA"), true);
  assert.equal(isWebpSource("data:image/webp;base64,AAAA"), true);
  assert.equal(isWebpSource("/brand/laumsa-logo.webp"), true);
  assert.equal(isWebpSource("/brand/laumsa-logo.webp?v=2"), true);
  assert.equal(isWebpSource("data:image/jpeg;base64,AAAA"), false);
  assert.equal(isWebpSource("data:image/png;base64,AAAA"), false);
  assert.equal(isWebpSource("/brand/laumsa-logo.png"), false);
  assert.equal(isWebpSource(""), false);
});

test("only the active slide and its neighbours load images", () => {
  assert.equal(shouldLoadSlideImage(0, 0), true);
  assert.equal(shouldLoadSlideImage(0, 1), true);
  assert.equal(shouldLoadSlideImage(0, 2), false);
  assert.equal(shouldLoadSlideImage(5, 4), true);
  assert.equal(shouldLoadSlideImage(5, 5), true);
  assert.equal(shouldLoadSlideImage(5, 6), true);
  assert.equal(shouldLoadSlideImage(5, 3), false);
  assert.equal(shouldLoadSlideImage(5, 7), false);
  assert.equal(shouldLoadSlideImage(5, 5, 0), true);
  assert.equal(shouldLoadSlideImage(5, 6, 0), false);
});

test("clampSlideIndex keeps navigation inside the slide list", () => {
  assert.equal(clampSlideIndex(-3, 5), 0);
  assert.equal(clampSlideIndex(99, 5), 4);
  assert.equal(clampSlideIndex(2.4, 5), 2);
  assert.equal(clampSlideIndex(Number.NaN, 5), 0);
  assert.equal(clampSlideIndex(2, 0), 0);
});

test("nearestCenterIndex picks the slide closest to the scroll centre", () => {
  const centers = [100, 300, 500];
  assert.equal(nearestCenterIndex(centers, 90), 0);
  assert.equal(nearestCenterIndex(centers, 280), 1);
  assert.equal(nearestCenterIndex(centers, 520), 2);
  assert.equal(nearestCenterIndex([], 100), 0);
});

test("scroll-snap detection falls back to stacked when unsupported", () => {
  assert.equal(
    detectScrollSnapSupport(undefined, { scrollSnapType: "" } as never),
    true,
  );
  assert.equal(
    detectScrollSnapSupport(undefined, { WebkitScrollSnapType: "" } as never),
    true,
  );
  assert.equal(
    detectScrollSnapSupport((property) => property === "scroll-snap-type"),
    true,
  );
  assert.equal(
    detectScrollSnapSupport(
      (property) => property === "-webkit-scroll-snap-type",
    ),
    true,
  );
  assert.equal(
    detectScrollSnapSupport(() => false, {} as never),
    false,
  );
  assert.equal(
    detectScrollSnapSupport(() => {
      throw new Error("no CSS.supports");
    }, {} as never),
    false,
  );
  assert.equal(detectScrollSnapSupport(), false);
});
