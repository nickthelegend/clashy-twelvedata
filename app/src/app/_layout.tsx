// first: quiets a third-party dev probe before Privy's modules load (see the file)
import '@/ui/dev-console';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme, router, Stack, ThemeProvider, usePathname, type ErrorBoundaryProps, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Pressable, Text, View } from 'react-native';
import { Sidebar, RightRail } from '@/ui/desk';
import { useLayout } from '@/ui/layout';
import { ClashyWallet, useWallet } from '@/chain/wallet';
import { restoreVenue } from '@/games/kit/venue-round';
import { TourOverlay } from '@/tour';
import { CreateProvider } from '@/ui/create';
import { MoneyGateProvider } from '@/ui/money-gate';
import { C } from '@/ui/tokens';
import { keepRef, refFromUrl, track } from '@/data/growth';

SplashScreen.preventAutoHideAsync();

// Web: haptics map to navigator.vibrate, which the browser blocks (and logs as an error) until the person has tapped
// the page. Games fire haptics on their own events (a round resolving, the VS intro), so only vibrate after a tap.
if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
  const vibrate = navigator.vibrate.bind(navigator);
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  navigator.vibrate = ((pattern: VibratePattern) => (activation && !activation.hasBeenActive ? false : vibrate(pattern))) as Navigator['vibrate'];
}

// Web: text fields draw their own focused look (the field surface), so drop the browser's blue focus ring on them;
// buttons and links keep a visible ring for keyboard users. Also stop the rubber-band overscroll and tap flash.
if (typeof document !== 'undefined' && !document.getElementById('clashy-web-css')) {
  const el = document.createElement('style');
  el.id = 'clashy-web-css';
  el.textContent = 'input,textarea{outline:none!important;caret-color:#AB9FF2}'
    + '[role=button]:focus-visible,a:focus-visible{outline:2px solid #AEB6FF;outline-offset:2px}'
    + 'html,body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent;background:#000}'
    + 'input::placeholder,textarea::placeholder{color:#5A5A64}';
  document.head.appendChild(el);
}

/** A screen that throws shows this instead of a black page: what broke, and a way back to Play. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const back = () => { router.replace('/arena' as Href); void retry(); };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ color: C.ink, fontSize: 26, fontWeight: '700', textAlign: 'center' }}>Something broke</Text>
      <Text style={{ color: C.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 8, maxWidth: 340 }}>
        {error.message || 'This screen hit an error.'}
      </Text>
      <Pressable onPress={back} accessibilityRole="button" style={({ pressed }) => ({ marginTop: 22, height: 52, paddingHorizontal: 28, borderRadius: 26, backgroundColor: C.ink, justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <Text style={{ color: '#000', fontSize: 17, fontWeight: '600' }}>Back to Play</Text>
      </Pressable>
      <Pressable onPress={() => void retry()} accessibilityRole="button" style={{ marginTop: 10, minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: C.muted, fontSize: 15 }}>Try again</Text>
      </Pressable>
    </View>
  );
}

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, text: C.ink, border: C.line, primary: C.brand } };
const ONBOARDED_KEY = 'clashy:onboarded';
/** First-visit paths that open as themselves, without the welcome slides first. */
const DEEP_LINK = /^\/(legal|c\/|clash|practice|games|season|war)/;

function RestoreVenueOrders() {
  const { signer } = useWallet();
  useEffect(() => { if (signer) void restoreVenue(signer).catch(() => {}); }, [signer]);
  return null;
}

/** Growth scorecard: one visit a day, the inviter's code from a ?ref= link, and the first sign-in on this device. */
function GrowthEvents() {
  const wallet = useWallet();
  useEffect(() => { void keepRef(refFromUrl()).then(() => track('visit', { daily: true })); }, []);
  useEffect(() => { if (wallet.status === 'in') void track('signin', { once: true }); }, [wallet.status]);
  return null;
}

/** Web: the root layout and each screen arrive as their own script chunks and draw nothing until they land, so the
 *  page's boot mark (public/index.html, fixed over the app) stays up until the first screen has drawn some text, then
 *  fades (5 s at most from here; the page's own CSS hides it after 8 s whatever happens). */
function useHideBootMark(on: boolean) {
  useEffect(() => {
    if (!on || typeof document === 'undefined') return;
    const boot = document.getElementById('clashy-boot');
    if (!boot) return;
    const t0 = Date.now();
    // a timer, not requestAnimationFrame: a tab opened in the background runs no frames, but its timers still run
    const h = setInterval(() => {
      const el = document.getElementById('clashy-stack');
      if ((el && el.innerText.trim().length > 0) || Date.now() - t0 > 5000) {
        clearInterval(h);
        boot.style.opacity = '0';
        setTimeout(() => boot.remove(), 300);
      }
    }, 50);
    return () => clearInterval(h);
  }, [on]);
}

export default function Root() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const [checked, setChecked] = useState(false);
  const [firstOpen, setFirstOpen] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(ONBOARDED_KEY).then((v) => setFirstOpen(!v)).catch(() => setFirstOpen(false)).finally(() => setChecked(true));
  }, []);
  const path = usePathname();
  const { desk, wide } = useLayout();
  const [collapsed, setCollapsed] = useState(false);
  const sidebars = desk && ['/onchain', '/onchain-clan', '/onchain-royale', '/settings'].includes(path);
  useEffect(() => { if (loaded && checked) SplashScreen.hideAsync(); }, [loaded, checked]);
  // a link to a page (a legal page from the landing's footer, a challenge link, Play free into a practice clash, a game)
  // shows that page on a first visit instead of the welcome slides; the path is only read once, at that first check
  useEffect(() => { if (loaded && checked && firstOpen && !DEEP_LINK.test(path)) router.replace('/welcome'); }, [loaded, checked, firstOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // web: the page's boot mark (public/index.html) stays over the app until its first screen has drawn
  useHideBootMark(loaded && checked);
  if (!loaded || !checked) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.bg }}>
      <ClashyWallet>
      <RestoreVenueOrders />
      <GrowthEvents />
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <CreateProvider>
        <MoneyGateProvider>
        <View style={{ flex: 1, flexDirection: 'row' }}>
        {sidebars && <Sidebar standalone collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />}
        <View nativeID="clashy-stack" style={{ flex: 1, minWidth: 0 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="leaderboard" />
          <Stack.Screen name="u/[id]" />
          <Stack.Screen name="stash" />
          <Stack.Screen name="cup" />
          <Stack.Screen name="season" />
          <Stack.Screen name="inbox" />
          <Stack.Screen name="clan-chat" />
          <Stack.Screen name="squads/discover" />
          <Stack.Screen name="onchain" options={{ gestureEnabled: false }} />
          <Stack.Screen name="clash" options={{ gestureEnabled: false }} />
          <Stack.Screen name="onchain-clan" />
          <Stack.Screen name="onchain-royale" options={{ gestureEnabled: false }} />
          <Stack.Screen name="stock/[sym]" />
          <Stack.Screen name="search" options={{ animation: "fade" }} />
          <Stack.Screen name="post/[seq]" />
          <Stack.Screen name="match/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="help" />
          <Stack.Screen name="squad/[id]" />
          <Stack.Screen name="wallet" />
          <Stack.Screen name="portfolio" />
          <Stack.Screen name="practice/index" />
          <Stack.Screen name="practice/clash" />
          <Stack.Screen name="practice/[market]" />
          <Stack.Screen name="trade/[id]" />
          <Stack.Screen name="dm/[peer]" />
          <Stack.Screen name="edit-profile" />
        </Stack>
        </View>
        {sidebars && wide && <RightRail />}
        </View>
        <TourOverlay />
        </MoneyGateProvider>
        </CreateProvider>
      </ThemeProvider>
      </ClashyWallet>
    </GestureHandlerRootView>
  );
}
