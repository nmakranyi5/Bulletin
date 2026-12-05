export const SWIPE_VELOCITY = 400;
// How long a card takes to fly off the screen after a finger swipe (it eases out, so it starts
// quick and settles). Was 150, then 380; slower so it doesn't blur past.
export const SWIPE_FLY_MS = 520;
// The same for the X / check buttons. There's no finger to hand over momentum, so this one is
// slower and eases in as well as out, which is what makes it feel smooth instead of snapping.
export const SWIPE_BUTTON_MS = 820;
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
