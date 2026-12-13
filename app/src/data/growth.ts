// First-party product events for Clashy's growth scorecard (server/src/db.ts metrics(): weekly players, D1/D7/D30,
// clashes per player, the share of players who came from an invite). What is sent: a random id kept on this device,
// the event name and, for invites, the inviter's referral code. No wallet, email, name or IP is stored with an event.
// Every call is fire-and-forget: if the server can't be reached, nothing in the app changes.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { SOCIAL } from '@/chain/social-api';

export type GrowthEvent = 'visit' | 'first_clash' | 'clash_done' | 'signin' | 'invite_share' | 'invite_open' | 'squad_join';

const ANON_KEY = 'clashy:anon';
const REF_KEY = 'clashy:ref';
const ONCE_KEY = (name: string) => `clashy:event-once:${name}`;
/** A referral code: a handle or the first characters of a wallet (the server checks the same pattern). */
export const isRef = (s: unknown): s is string => typeof s === 'string' && /^[A-Za-z0-9_.-]{1,44}$/.test(s);

let anon: Promise<string> | null = null;
function anonId(): Promise<string> {
  anon ??= AsyncStorage.getItem(ANON_KEY).then(async (v) => {
    if (v && /^[a-z0-9]{16,40}$/.test(v)) return v;
    const id = Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
    await AsyncStorage.setItem(ANON_KEY, id);
    return id;
  });
  return anon;
}

/** This player's referral code for share links: their handle when signed in with one, else a stable guest code made
 *  from this device's random id ("g-" + 10 characters), so a guest's shares are credited too. */
export async function myRef(handle?: string | null): Promise<string> {
  if (isRef(handle)) return handle;
  return `g-${(await anonId()).slice(0, 10)}`;
}

let inviteCounted = false;
/** A friend's practice link (?ref=): count the open once per device, once per page load (dev mounts screens twice). */
export function countInviteOpen() {
  const r = refFromUrl();
  if (r && !inviteCounted) { inviteCounted = true; void track('invite_open', { once: true, ref: r }); }
}

/** The first invite that brought this device here (first touch wins), or null. */
export async function savedRef(): Promise<string | null> {
  const v = await AsyncStorage.getItem(REF_KEY).catch(() => null);
  return isRef(v) ? v : null;
}
/** Keep the inviter's code if this device has none yet. */
export async function keepRef(ref: unknown) {
  if (!isRef(ref)) return;
  if (!(await savedRef())) await AsyncStorage.setItem(REF_KEY, ref).catch(() => {});
}
/** Web: a `?ref=` on the URL the player arrived on. */
export function refFromUrl(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const r = new URLSearchParams(window.location.search).get('ref');
  return isRef(r) ? r : null;
}

/** Send one event. `once` events are sent at most once per device; `daily` at most once a day. */
export async function track(name: GrowthEvent, opts: { once?: boolean; daily?: boolean; ref?: string | null } = {}) {
  try {
    if (opts.once || opts.daily) {
      const k = ONCE_KEY(name), seen = await AsyncStorage.getItem(k), today = String(Math.floor(Date.now() / 86_400_000));
      if (seen && (opts.once || seen === today)) return;
      await AsyncStorage.setItem(k, today);
    }
    const ref = opts.ref ?? (name === 'first_clash' || name === 'invite_open' ? await savedRef() : null);
    await fetch(`${SOCIAL}/v1/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ anon: await anonId(), name, ...(isRef(ref) ? { ref } : {}) }),
    });
  } catch { /* offline or blocked: the scorecard misses one event, the player notices nothing */ }
}

/** A finished clash (practice or on chain): the first one is also the device's first clash. */
export function trackClashDone() {
  void track('first_clash', { once: true });
  void track('clash_done');
}
