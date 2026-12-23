import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { isReduceMotion } from '../a11y/reduceMotion';
import { useTheme } from '../theme/useTheme';

/** Loops 0 → 1 → 0 while `on`. */
function usePulse(on: boolean, duration: number): Animated.Value {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on || isReduceMotion()) {
      value.setValue(on ? 1 : 0);
      return undefined;
    }
    const step = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration: duration / 2,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => {
      loop.stop();
      value.setValue(0);
    };
  }, [on, duration, value]);
  return value;
}

/** A thin ring showing the share (0–1) that is left. */
export function RingArc({ size, stroke, share }: { size: number; stroke: number; share: number }) {
  const { colors } = useTheme();
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const shown = Math.min(1, Math.max(0, share));
  const common = { cx: size / 2, cy: size / 2, r: radius, fill: 'none', strokeWidth: stroke };
  return (
    <Svg width={size} height={size} style={styles.turned}>
      <Circle {...common} stroke={colors.brand} strokeOpacity={0.18} />
      {shown > 0 ? (
        <Circle
          {...common}
          stroke={colors.brand}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - shown)}
        />
      ) : null}
    </Svg>
  );
}

/** The big calm circle: empties while working, fills up while resting. */
export function FocusRing({
  size,
  share,
  resting,
  still,
  alerting,
  children,
}: {
  size: number;
  /** 0–1 of the phase that is left. */
  share: number;
  resting: boolean;
  /** Paused or over: no glow. */
  still: boolean;
  /** A signal waiting to be noticed: the circle pulses. */
  alerting: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const breath = usePulse(!still, 8000);
  const alarm = usePulse(alerting, 1400);
  return (
    <View style={{ height: size, width: size }}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [still ? 0.25 : 0.6, 1] }) },
        ]}
      >
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="focus-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.brand} stopOpacity={0.2} />
              <Stop offset="1" stopColor={colors.brand} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#focus-glow)" />
        </Svg>
      </Animated.View>
      {alerting ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderColor: colors.brand,
              borderRadius: size / 2,
              borderWidth: 3,
              opacity: alarm.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.8] }),
              transform: [{ scale: alarm.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
            },
          ]}
        />
      ) : null}
      <RingArc size={size} stroke={8} share={resting ? 1 - share : share} />
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  turned: { transform: [{ rotate: '-90deg' }] },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
});
