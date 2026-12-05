import { useEffect } from 'react';
import { Alert, useWindowDimensions } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';

import { SWIPE_FLY_MS, SWIPE_VELOCITY, swipeMetrics } from '../../constants/app';
import { t } from '../../../lib/i18n';

// Drag/swipe animation for the discover deck. `onSwiped` runs on the JS thread once
// the card has flown off screen (direction > 0 means interested).
export function useSwipeDeck(
  topCardId: string | undefined,
  interestsRemaining: number,
  onSwiped: (direction: number) => void,
  onTap: () => void,
  // What to do instead of the "out of interests" alert when a swipe right isn't allowed
  // (guest mode opens its sign-up prompt here).
  onBlockedRight?: () => void
) {
  const { width } = useWindowDimensions();
  const { threshold: SWIPE_THRESHOLD, distance: SWIPE_DISTANCE } = swipeMetrics(width);
  const translateX = useSharedValue(0);
  const cardOpacity = useSharedValue(1);
  const interestsRemainingSV = useSharedValue(interestsRemaining);

  /*
   * Whenever React switches to a new top card,
   * reset its animation state.
   */
  useEffect(() => {
    if (!topCardId) return;

    translateX.value = 0;
    cardOpacity.value = 1;
  }, [topCardId]);

  useEffect(() => {
    interestsRemainingSV.value = interestsRemaining;
  }, [interestsRemaining]);

  const showOutOfInterests = () => {
    if (onBlockedRight) onBlockedRight();
    else Alert.alert(t('discover.outTitle'), t('discover.outBody'));
  };

  /*
   * Used by the physical X / Check buttons.
   * This starts from JS, so calling this function directly is safe.
   */
  const buttonSwipe = (direction: number) => {
    if (direction > 0 && interestsRemaining <= 0) {
      translateX.value = withSpring(0, { damping: 18, stiffness: 180 });
      showOutOfInterests();
      return;
    }

    translateX.value = withTiming(
      direction * SWIPE_DISTANCE,
      { duration: SWIPE_FLY_MS, easing: Easing.bezier(0.22, 0.8, 0.3, 1) },
      (finished) => {
        if (!finished) return;

        cardOpacity.value = 0;
        runOnJS(onSwiped)(direction);
      }
    );
  };

  /*
   * Gesture callbacks run as Reanimated worklets on native.
   * Keep all animation logic directly inside them.
   */
  const pan = Gesture.Pan()
    // Horizontal drags swipe the card; vertical drags are left to the scroll view
    // of an expanded card.
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((event) => {
      translateX.value = event.translationX;
    })
    .onEnd((event) => {
      const shouldSwipe =
        Math.abs(event.translationX) > SWIPE_THRESHOLD ||
        Math.abs(event.velocityX) > SWIPE_VELOCITY;

      if (shouldSwipe) {
        const direction =
          Math.abs(event.velocityX) > SWIPE_VELOCITY
            ? Math.sign(event.velocityX)
            : Math.sign(event.translationX);

        const resolvedDirection = direction || 1;

        if (resolvedDirection > 0 && interestsRemainingSV.value <= 0) {
          translateX.value = withSpring(0, { damping: 18, stiffness: 180 });
          runOnJS(showOutOfInterests)();
          return;
        }

        translateX.value = withTiming(
          resolvedDirection * SWIPE_DISTANCE,
          { duration: SWIPE_FLY_MS, easing: Easing.bezier(0.22, 0.8, 0.3, 1) },
          (finished) => {
            if (!finished) return;

            cardOpacity.value = 0;
            runOnJS(onSwiped)(resolvedDirection);
          }
        );

        return;
      }

      translateX.value = withSpring(0, {
        damping: 18,
        stiffness: 180,
      });
    });

  // A tap (finger barely moves) expands the card; a drag is a swipe.
  const tap = Gesture.Tap()
    .maxDistance(10)
    .onEnd((_event, success) => {
      if (success) runOnJS(onTap)();
    });

  const gesture = Gesture.Race(pan, tap);

  // The card fades out over the second half of its flight, so it doesn't just vanish at the end.
  const cardStyle = useAnimatedStyle(() => ({
    opacity:
      cardOpacity.value *
      interpolate(
        Math.abs(translateX.value),
        [0, SWIPE_DISTANCE * 0.5, SWIPE_DISTANCE],
        [1, 1, 0],
        'clamp'
      ),
    transform: [
      {
        translateX: translateX.value,
      },
      {
        rotate: `${interpolate(translateX.value, [-width / 2, 0, width / 2], [-7, 0, 7])}deg`,
      },
    ],
  }));

  const passStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, 0], [1, 0], 'clamp'),
  }));

  const interestedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, SWIPE_THRESHOLD], [0, 1], 'clamp'),
  }));

  // The card underneath grows into place as the top one leaves, instead of popping forward.
  const nextCardStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: interpolate(
          Math.abs(translateX.value),
          [0, SWIPE_THRESHOLD * 1.6],
          [0.94, 1],
          'clamp'
        ),
      },
    ],
  }));

  // Cards that aren't on top use the same layout (so they aren't rebuilt when one becomes the
  // top card) but no touch handling.
  const idleGesture = Gesture.Pan().enabled(false);

  return {
    gesture,
    idleGesture,
    buttonSwipe,
    cardStyle,
    nextCardStyle,
    passStyle,
    interestedStyle,
  };
}
