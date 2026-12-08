import { BadgeCheck } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../../lib/app-theme';
import { reduceMotion } from '../../lib/motion';

// The big green check that pops in when someone finishes verifying something.
export function CongratsBadge() {
  const c = useTheme().colors;
  const scale = useRef(new Animated.Value(0.4)).current;
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const native = Platform.OS !== 'web';
    if (reduceMotion()) {
      scale.setValue(1);
      ring.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: native }),
      Animated.timing(ring, { toValue: 1, duration: 900, useNativeDriver: native }),
    ]).start();
  }, []);

  return (
    <View style={styles.wrap} accessible={false}>
      <Animated.View
        style={[
          styles.ring,
          {
            borderColor: c.green,
            opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
            transform: [
              { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.7] }) },
            ],
          },
        ]}
      />
      <Animated.View style={[styles.circle, { backgroundColor: c.green, transform: [{ scale }] }]}>
        <BadgeCheck size={40} color="#FFFFFF" strokeWidth={2.4} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', height: 96, marginBottom: 4 },
  ring: { position: 'absolute', width: 72, height: 72, borderRadius: 36, borderWidth: 3 },
  circle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
