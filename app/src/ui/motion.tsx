// Motion shared by every screen: sections rise in once when a screen first mounts (staggered, springy, short),
// list rows follow on a tighter stagger, and numbers glide between values instead of jumping. Reanimated's layout
// animations honour the OS "reduce motion" setting, so all of this switches off there.
import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';

/** A screen section that rises in. `i` is its order on the screen (each step waits 70 ms). */
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(i, 8) * 70).duration(460).springify().damping(20).stiffness(180)} style={style}>
      {children}
    </Animated.View>
  );
}

/** A list row: a tighter stagger, and only the first dozen rows wait at all. */
export function RowIn({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(i, 12) * 40).duration(360).springify().damping(22).stiffness(200)} style={style}>
      {children}
    </Animated.View>
  );
}

/** Art or a badge that pops in with a little overshoot. */
export function Pop({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={ZoomIn.delay(i * 90).springify().damping(11).stiffness(200)} style={style}>
      {children}
    </Animated.View>
  );
}

/** A value that glides from where it was to where it is now (ease-out, `ms` long), so a live balance never jumps. */
export function useGlide(to: number, ms = 900) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  const from = useRef(reduce ? to : 0);
  useEffect(() => {
    if (reduce) { from.current = to; setV(to); return; }
    const start = from.current, t0 = Date.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      const x = start + (to - start) * (1 - Math.pow(1 - k, 3));
      from.current = x; setV(x);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, reduce]);
  return v;
}

/** Dollars that glide, with the cents dimmed (the house money style). */
export function GlideMoney({ value, size = 26, color, centsColor, style }: { value: number; size?: number; color: string; centsColor: string; style?: StyleProp<TextStyle> }) {
  const v = useGlide(value);
  const [w, c] = Math.max(0, v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');
  return (
    <Text style={[{ fontSize: size, letterSpacing: -size * 0.035, color, fontVariant: ['tabular-nums'] }, style]}>
      ${w}<Text style={{ color: centsColor }}>.{c}</Text>
    </Text>
  );
}

/** Wraps each direct child in a Rise, in order: a whole screen's sections stagger in with one wrapper. */
export function Stagger({ children, from = 0 }: { children: ReactNode; from?: number }) {
  return <>{Children.toArray(children).map((c, i) => <Rise key={isValidElement(c) && c.key != null ? c.key : i} i={from + i}>{c}</Rise>)}</>;
}
