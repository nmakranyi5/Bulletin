import { AccessibilityInfo, LayoutAnimation } from 'react-native';

// People who turn on "reduce motion" (in their phone's accessibility settings, or the browser's
// prefers-reduced-motion) get the screens without the slide/pop animations.
let reduce = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((on) => {
    reduce = on;
  })
  .catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => {
  reduce = on;
});

export const reduceMotion = () => reduce;

// Smooths the next layout change (a card opening) unless motion is reduced.
export function easeNextLayout() {
  if (!reduce) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
}
