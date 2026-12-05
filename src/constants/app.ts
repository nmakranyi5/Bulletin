export const SWIPE_VELOCITY = 400;
// How long a card takes to fly off the screen after a swipe (it eases out, so it starts quick
// and settles). Was 150; slower so it doesn't blur past.
export const SWIPE_FLY_MS = 380;
export const MAX_INTERESTS = 10;

// Cards never get wider than this (tablets, landscape, split view).
export const CARD_MAX_WIDTH = 460;
// Windows shorter than this (iPhone SE class) get the compact card layout.
export const COMPACT_HEIGHT = 740;
// Web windows at least this wide get a sidebar instead of the bottom tab bar.
export const DESKTOP_MIN_WIDTH = 900;

// Swipe distances scale with the window, so compute them from the live width.
export function swipeMetrics(width: number) {
  return { threshold: width * 0.28, distance: width * 1.4 };
}
