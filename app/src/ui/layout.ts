// Responsive layout: phone (bottom tabs), desktop (sidebar shell). One codebase for app.clashy.fun and the phone app.
import { Platform, useWindowDimensions, ViewStyle } from 'react-native';

export const BP = { desk: 900, wide: 1240 } as const;

export function useLayout() {
  const { width } = useWindowDimensions();
  const desk = Platform.OS === 'web' && width >= BP.desk;
  return { width, desk, wide: desk && width >= BP.wide };
}

/** Centers a page's content column on desktop; no-op on phones. Wide screens (1240+) give the usual 720-820 px
 *  page columns 160 px more, so a 1440 window isn't a phone strip; narrow forms (under 720) keep their width. */
const columnCap = (max: number, wide: boolean) => (wide && max >= 720 && max <= 820 ? max + 160 : max);
export function useDeskColumn(max = 1080): ViewStyle {
  const { desk, wide } = useLayout();
  return desk ? { width: '100%', maxWidth: columnCap(max, wide), alignSelf: 'center' } : {};
}
/** The width of a useDeskColumn(max) column in this window, for charts sized in pixels. */
export function useColumnWidth(max = 1080) {
  const { width, wide } = useLayout();
  return Math.min(width, columnCap(max, wide));
}

/** Remembered UI prefs on web (sidebar collapsed). Storage can be blocked, so every access is guarded. */
export const pref = {
  get(k: string): string | null {
    try { return Platform.OS === 'web' ? globalThis.localStorage?.getItem(`clashy:${k}`) ?? null : null; } catch { return null; }
  },
  set(k: string, v: string) {
    try { if (Platform.OS === 'web') globalThis.localStorage?.setItem(`clashy:${k}`, v); } catch { /* storage unavailable */ }
  },
};
