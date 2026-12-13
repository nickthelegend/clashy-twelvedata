// MIT · Copyright (c) 2026 Nivesh Gajengi
// The money gate (growth item G6): before a player's first stake (an on-chain clash, a Royale entry, a squad war, a
// chest deposit, a game trade) on any network, one sheet asks for the 18+ line; and where /api/geo says money play is
// off, money features say so calmly and point to practice, which stays open everywhere with free sponsor prizes.
// Practice never reaches this gate. The rules live in src/data/money-gate.ts, the list in src/data/geo.ts, and the
// mainnet relay checks the same list itself (chain/scripts/geo-gate.ts), so this is not the only line of defence.
//
//   const gate = useMoneyGate();
//   if (!(await gate.ensure())) return;   // before sending a stake: false = blocked here, or the player said not now
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { IS_MAINNET, REAL_MONEY } from '@/chain/client';
import { fetchGeo } from '@/chain/geo';
import { hasSocialSession, social } from '@/chain/social-api';
import { useWallet } from '@/chain/wallet';
import { AGE_ATTEST, ageConfirmed, gateStatus, geoVerdict, type AgeRecord, type GateStatus, type GeoVerdict } from '@/data/money-gate';
import { ART, Btn, Pending, Row, Txt } from './kit';
import { MONEY } from './money-copy';
import { Sheet } from './sheet';
import { C, FONT } from './tokens';

const AGE_KEY = 'clashy:age18:v1';
const BUILD = { mainnet: IS_MAINNET, realMoney: REAL_MONEY };

type Gate = {
  status: GateStatus;
  verdict: GeoVerdict | null;
  /** Checks the location (once) and asks for the 18+ line if needed. Resolves true when a stake may go ahead. */
  ensure: () => Promise<boolean>;
  /** Opens the 18+ sheet without waiting on it (the game-trade strip's button). */
  ask: () => void;
  /** Starts the location check now, so a screen can show the blocked state before anyone taps. */
  check: () => void;
};
const Ctx = createContext<Gate | null>(null);

export function useMoneyGate(opts: { check?: boolean } = {}): Gate {
  const g = useContext(Ctx);
  if (!g) throw new Error('useMoneyGate needs <MoneyGateProvider> (src/app/_layout.tsx)');
  useEffect(() => { if (opts.check) g.check(); }, [opts.check]); // eslint-disable-line react-hooks/exhaustive-deps
  return g;
}

export function MoneyGateProvider({ children }: { children: ReactNode }) {
  const { signer } = useWallet();
  const [verdict, setVerdict] = useState<GeoVerdict | null>(null);
  const [age, setAge] = useState<(AgeRecord & { synced?: string[] }) | null | undefined>(undefined);
  const [sheet, setSheet] = useState<null | 'age' | 'blocked'>(null);
  const waiter = useRef<((ok: boolean) => void) | null>(null);
  const checking = useRef<Promise<GeoVerdict> | null>(null);

  const loaded = useRef<Promise<AgeRecord | null> | null>(null);
  loaded.current ??= AsyncStorage.getItem(AGE_KEY).then((v) => (v ? JSON.parse(v) as AgeRecord : null)).catch(() => null);
  useEffect(() => { void loaded.current!.then((r) => setAge((a) => (a === undefined ? r : a))); }, []);

  const check = useCallback((): Promise<GeoVerdict> => {
    checking.current ??= fetchGeo(IS_MAINNET).then((f) => {
      const v = geoVerdict(f.answer, BUILD, f.why);
      setVerdict(v);
      // a failed check is tried again on the next stake; a real answer is kept for the session
      if (!f.answer) checking.current = null;
      return v;
    });
    return checking.current;
  }, []);

  // the confirmation also goes with the wallet's profile on the social server, once per wallet, when that wallet
  // already has a session there (no extra signature prompt just for this)
  useEffect(() => {
    if (!signer || !ageConfirmed(age)) return;
    const w = signer.publicKey.toBase58();
    if (age!.synced?.includes(w)) return;
    let live = true;
    void hasSocialSession(w).then((ok) => ok && social(signer, '/v1/me/attest', { method: 'PUT', body: { version: age!.version } }))
      .then((done) => {
        if (!done || !live) return;
        const next = { ...age!, synced: [...(age!.synced ?? []), w] };
        setAge(next);
        void AsyncStorage.setItem(AGE_KEY, JSON.stringify(next)).catch(() => {});
      })
      .catch(() => { /* the device record is the gate; the profile copy is retried next session */ });
    return () => { live = false; };
  }, [signer, age]);

  const settle = (ok: boolean) => { const w = waiter.current; waiter.current = null; w?.(ok); };
  const ensure = useCallback(async () => {
    const v = verdict ?? await check();
    if (v.money === 'blocked') { setSheet('blocked'); return false; }
    if (ageConfirmed(age === undefined ? await loaded.current : age)) return true;
    settle(false); // a sheet already waiting loses to the newest tap
    setSheet('age');
    return new Promise<boolean>((ok) => { waiter.current = ok; });
  }, [verdict, age, check]);

  const confirm = () => {
    const rec = { version: AGE_ATTEST.version, at: Date.now() };
    setAge(rec);
    void AsyncStorage.setItem(AGE_KEY, JSON.stringify(rec)).catch(() => {});
    setSheet(null);
    settle(true);
  };
  const close = () => { setSheet(null); settle(false); };
  const go = (href: string) => () => { close(); router.push(href as Href); };

  const gate = useMemo<Gate>(() => ({
    status: age === undefined ? 'checking' : gateStatus(verdict, age),
    verdict, ensure, check: () => { void check(); }, ask: () => { void ensure(); },
  }), [verdict, age, ensure, check]);

  return (
    <Ctx.Provider value={gate}>
      {children}
      <Sheet open={sheet === 'age'} onClose={close} title="One quick check">
        <View style={{ alignItems: 'center', paddingTop: 4, paddingBottom: 6 }}>
          <Image source={ART.limits} style={{ width: 96, height: 96 }} contentFit="contain" />
        </View>
        <View style={{ backgroundColor: C.s2, borderRadius: 18, padding: 16, marginTop: 10 }}>
          <Txt v="label" style={{ fontSize: 17, lineHeight: 23 }}>{AGE_ATTEST.text}</Txt>
          <Txt v="small" style={{ marginTop: 8, lineHeight: 19 }}>
            {REAL_MONEY ? 'Stakes here are real USDC.' : IS_MAINNET ? 'Stakes on mainnet are real USDC.' : `Stakes here are ${MONEY.usdc}, with no value. We ask once now, so it's settled before real money.`} Practice never asks.
          </Txt>
        </View>
        <Row style={{ gap: 18, justifyContent: 'center', marginTop: 14 }}>
          <Pressable onPress={go('/legal/terms')} accessibilityRole="link" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Txt v="label" color={C.brandSoft}>Terms</Txt>
          </Pressable>
          <Pressable onPress={go('/legal/responsible')} accessibilityRole="link" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Txt v="label" color={C.brandSoft}>Responsible play</Txt>
          </Pressable>
        </Row>
        <Btn title="I'm 18 or older" kind="white" h={52} style={{ borderRadius: 26, marginTop: 6 }} onPress={confirm} />
        <Pressable onPress={close} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 14 }}>
          <Txt v="label" color={C.muted}>Not now · keep practising</Txt>
        </Pressable>
      </Sheet>
      <Sheet open={sheet === 'blocked'} onClose={close} title="Not available here" sub="Practice is.">
        <BlockedBody reason={verdict?.reason} onPractice={go('/practice')} onClose={close} />
      </Sheet>
    </Ctx.Provider>
  );
}

function BlockedBody({ reason, onPractice, onClose }: { reason?: string; onPractice: () => void; onClose: () => void }) {
  return (
    <View>
      <View style={{ backgroundColor: C.s2, borderRadius: 18, padding: 16, marginTop: 4 }}>
        <Txt v="small" color={C.ink} style={{ fontSize: 15, lineHeight: 21 }}>{reason ?? 'Money play is off here for now.'}</Txt>
        <Txt v="small" style={{ marginTop: 8, lineHeight: 19 }}>Practice clashes, every game on live prices and free sponsor prizes stay open.</Txt>
      </View>
      <Btn title="Play practice" kind="white" h={52} style={{ borderRadius: 26, marginTop: 16 }} onPress={onPractice} />
      <Pressable onPress={onClose} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 14 }}>
        <Txt v="label" color={C.muted}>Close</Txt>
      </Pressable>
    </View>
  );
}

/** On a money screen: the calm blocked card, or the quiet "couldn't check" notice on devnet; nothing otherwise. */
export function MoneyGateBanner() {
  const g = useMoneyGate({ check: true });
  if (g.verdict?.money === 'blocked') {
    return (
      <View testID="money-blocked" style={{ marginBottom: 14 }}>
        <Pending art={ART.radar} title="Not available where you are" body={`${g.verdict.reason} Practice and free sponsor prizes stay open.`}
          action="Play practice" primary onAction={() => router.push('/practice' as Href)} />
      </View>
    );
  }
  if (g.verdict?.notice) {
    return (
      <Row style={{ gap: 8, paddingVertical: 6, marginBottom: 6 }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.dim }} />
        <Txt v="small" style={{ flex: 1, ...FONT.semi, fontSize: 12.5 }}>{g.verdict.notice}</Txt>
      </Row>
    );
  }
  return null;
}
