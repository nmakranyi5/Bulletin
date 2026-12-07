import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';
import { COMPACT_HEIGHT } from '../constants/app';

// A card taller than this has room for the big photo area plus the full rundown; shorter than
// this and the content gets clipped, so the card switches to the compact layout.
export const TIGHT_CARD_HEIGHT = 650;
// Below this even the compact layout is full, so the "Tap for details" hint is left out.
export const VERY_TIGHT_CARD_HEIGHT = 470;

// Discover measures the room its cards really have and tells them here (0 = not measured).
// The window height alone can't tell: Safari's toolbars, the trade filter row and the tab bar all
// take a different amount.
const CardHeightContext = createContext(0);
export const CardHeightProvider = CardHeightContext.Provider;

export function useCardHeight() {
  return useContext(CardHeightContext);
}

// True on short screens (e.g. iPhone SE), or where a card has little room, so cards drop the
// big hero image.
export function useIsCompact() {
  const cardHeight = useContext(CardHeightContext);
  return (
    useWindowDimensions().height < COMPACT_HEIGHT ||
    (cardHeight > 0 && cardHeight < TIGHT_CARD_HEIGHT)
  );
}
