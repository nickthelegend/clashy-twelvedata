// MIT · Copyright (c) 2026 Nivesh Gajengi
// Phones: Mobile Wallet Adapter (MWA). The player connects the wallet app already on the phone: Seed Vault on a
// Seeker, or Phantom / Solflare on any Android phone. Clashy never holds the key; each transaction is signed in the
// wallet's own sheet, and the sponsor relay still pays every fee and rent.
//   - The build decides the cluster: a mainnet build asks the wallet for solana:mainnet, every other build for
//     solana:devnet.
//   - Connecting is one wallet sheet: authorize + Sign In With Solana. The SIWS proof (walletSiws.ts) is the relay
//     sign-in for this player, the wallet-app counterpart of a Privy access token.
//   - The MWA auth token is cached in SecureStore per cluster, so later signatures reuse the authorization.
//   - EXPO_PUBLIC_CLASHY_DEV_WALLET=1 (local stack and devnet automated tests only) swaps in the device test key.
//   - iOS has no Mobile Wallet Adapter: the iPhone build says so ("Setup required") instead of pretending.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Buffer } from 'buffer';
import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';
import type { Web3MobileWallet } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { IS_MAINNET, NET, PROGRAM_ID, programDeployed, type WalletSigner } from './client';
import { DeviceWallet, WalletCtx, useWallet, type WalletState } from './walletCore';
import { buildSignInInput, createSignInMessageText, mwaChain, readRelayToken, relayToken, signatureFrom, verifySignIn } from './walletSiws';

export { useWallet };
const DEV = process.env.EXPO_PUBLIC_CLASHY_DEV_WALLET === '1';
const CHAIN = mwaChain(IS_MAINNET);
const APP_IDENTITY = { name: 'Clashy', uri: 'https://play.clashy.fun', icon: 'favicon.ico' } as const;
// one stored connection per cluster: a devnet authorization never carries over to a mainnet build
const STORE = `clashy.mwa.v1.${CHAIN.replace(':', '_')}`;
const HINT = 'Seed Vault, Phantom or Solflare';

type Stored = { address: string; authToken: string; label?: string; relay?: string };

async function transact<T>(fn: (w: Web3MobileWallet) => Promise<T>): Promise<T> {
  // dynamic import: the native module exists only in the Android build
  const { transact: mwa } = await import('@solana-mobile/mobile-wallet-adapter-protocol-web3js');
  return mwa(fn);
}

const fromB64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));
const addressOf = (b64: string) => new PublicKey(fromB64(b64)).toBase58();

/** Plain words for what the wallet sheet or the MWA layer said. */
export function mwaError(e: unknown): string {
  const code = (e as { code?: string })?.code;
  const msg = e instanceof Error ? e.message : String(e);
  if (code === 'ERROR_WALLET_NOT_FOUND' || /wallet.?not.?found|no (installed )?wallet|ActivityNotFound/i.test(msg)) {
    return 'No Solana wallet app found on this phone. Install Phantom or Solflare, or use Seed Vault on a Seeker.';
  }
  if (code === 'ERROR_AUTHORIZATION_FAILED' || /declin|reject|cancel/i.test(msg)) return 'You cancelled in the wallet.';
  if (code === 'ERROR_SESSION_CLOSED' || /session.*(closed|terminated)/i.test(msg)) return 'The wallet closed before it answered. Try again.';
  return msg.length > 180 ? `${msg.slice(0, 180)}…` : msg;
}

/** Authorize (reusing the cached token when the wallet still accepts it) inside an open MWA session. */
async function reauthorize(w: Web3MobileWallet, s: Stored): Promise<string> {
  const auth = await w.authorize({ chain: CHAIN, identity: APP_IDENTITY, auth_token: s.authToken }).catch((e) => {
    if (/declin|reject|cancel/i.test(String((e as Error)?.message ?? e))) throw e;
    return w.authorize({ chain: CHAIN, identity: APP_IDENTITY });
  });
  if (addressOf(auth.accounts[0].address) !== s.address) throw new Error('The wallet switched accounts. Sign out and connect again.');
  return auth.auth_token;
}

/** One wallet sheet: authorize + SIWS. Wallets that ignore sign_in_payload are asked to sign the same text. */
async function connect(): Promise<Stored> {
  const input = buildSignInInput(CHAIN);
  return transact(async (w) => {
    const auth = await w.authorize({ chain: CHAIN, identity: APP_IDENTITY, sign_in_payload: input });
    const first = auth.accounts[0];
    const label = first.label?.trim() || undefined;
    const sir = auth.sign_in_result;
    if (sir) {
      const address = addressOf(sir.address);
      const signedMessage = fromB64(sir.signed_message);
      const signature = fromB64(sir.signature);
      const v = verifySignIn({ address, signedMessage, signature }, { input });
      if (!v.ok) throw new Error(`The wallet's sign-in did not verify (${v.reason}).`);
      return { address, authToken: auth.auth_token, label, relay: relayToken(signedMessage, signature) };
    }
    const address = addressOf(first.address);
    const relay = await signRelay(w, first.address, address).catch(() => undefined); // declined: asked again at first send
    return { address, authToken: auth.auth_token, label, relay };
  });
}

/** Ask the wallet to sign a fresh SIWS message (no transaction) for the relay. */
async function signRelay(w: Web3MobileWallet, b64Address: string, address: string): Promise<string> {
  const input = { ...buildSignInInput(CHAIN), address };
  const message = new Uint8Array(Buffer.from(createSignInMessageText(input), 'utf8'));
  const [signed] = await w.signMessages({ addresses: [b64Address], payloads: [message] });
  const signature = signatureFrom(signed, message, address);
  if (!signature) throw new Error("The wallet's signature did not verify.");
  const v = verifySignIn({ address, signedMessage: message, signature }, { input });
  if (!v.ok) throw new Error(`The wallet's sign-in did not verify (${v.reason}).`);
  return relayToken(message, signature);
}

function MwaWallet({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<Stored | null | undefined>(undefined); // undefined = still reading SecureStore
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    SecureStore.getItemAsync(STORE)
      .then((raw) => setStored(raw ? (JSON.parse(raw) as Stored) : null))
      .catch(() => setStored(null));
  }, []);

  const persist = useCallback(async (s: Stored | null) => {
    setStored(s);
    if (s) await SecureStore.setItemAsync(STORE, JSON.stringify(s));
    else await SecureStore.deleteItemAsync(STORE);
  }, []);

  const login = useCallback(() => {
    setBusy(true);
    setError(undefined);
    connect().then(persist).catch((e) => {
      const msg = mwaError(e);
      setError(msg);
      // fail loudly: the sign-in card may not show wallet.error, so the phone says it too
      if (msg !== 'You cancelled in the wallet.') Alert.alert('Connect a wallet', msg);
    }).finally(() => setBusy(false));
  }, [persist]);

  const logout = useCallback(() => {
    const s = stored;
    if (s) transact((w) => w.deauthorize({ auth_token: s.authToken })).catch(() => {});
    persist(null).catch(() => {});
  }, [stored, persist]);

  const signer = useMemo<WalletSigner | null>(() => {
    if (!stored) return null;
    const s = stored;
    const publicKey = new PublicKey(s.address);
    // every signature runs in its own MWA session, reusing (and refreshing) the cached authorization
    const sign = <T extends Transaction | VersionedTransaction>(tx: T) =>
      transact(async (w) => {
        const token = await reauthorize(w, s);
        if (token !== s.authToken) await persist({ ...s, authToken: token });
        const [signed] = await w.signTransactions({ transactions: [tx] });
        return signed;
      }).catch((e) => { throw new Error(mwaError(e)); });
    return {
      publicKey,
      kind: 'mwa',
      label: s.label ?? 'Mobile wallet',
      signTransaction: (tx) => sign(tx),
      signVersioned: (tx) => sign(tx),
      // a plain message (Mainnet Lite squad votes): the wallet's sheet shows the text; the signature is checked here
      signMessage: (message) => transact(async (w) => {
        await reauthorize(w, s);
        const [signed] = await w.signMessages({ addresses: [Buffer.from(publicKey.toBytes()).toString('base64')], payloads: [message] });
        const sig = signatureFrom(signed, message, s.address);
        if (!sig) throw new Error("The wallet's signature did not verify.");
        return sig;
      }).catch((e) => { throw new Error(mwaError(e)); }),
      // the relay sign-in: the cached SIWS proof while it is valid, else one more message for the wallet to sign
      authToken: async () => {
        if (s.relay) {
          const r = readRelayToken(s.relay, { chainId: CHAIN });
          if (r.ok && r.address === s.address && (r.expiresAt ?? 0) - Date.now() > 5 * 60_000) return s.relay;
        }
        const relay = await transact(async (w) => {
          await reauthorize(w, s);
          return signRelay(w, Buffer.from(publicKey.toBytes()).toString('base64'), s.address);
        }).catch((e) => { throw new Error(mwaError(e)); });
        await persist({ ...s, relay });
        return relay;
      },
    };
  }, [stored, persist]);

  const state = useMemo<WalletState>(() => {
    if (stored === undefined) return { status: 'loading', signer: null };
    if (!signer) return { status: busy ? 'loading' : 'out', signer: null, login, error, signInHint: HINT };
    return { status: 'in', signer, logout, signInHint: HINT };
  }, [stored, signer, busy, login, logout, error]);
  return <WalletCtx.Provider value={state}>{children}</WalletCtx.Provider>;
}

function Setup({ children, error }: { children: ReactNode; error: string }) {
  return <WalletCtx.Provider value={{ status: 'setup', signer: null, error }}>{children}</WalletCtx.Provider>;
}

export function ClashyWallet({ children }: { children: ReactNode }) {
  // a mainnet build before the mainnet deploy: every wallet screen says so instead of failing at the first send
  const [deployed, setDeployed] = useState<boolean | string | null>(IS_MAINNET ? null : true);
  useEffect(() => {
    if (IS_MAINNET) programDeployed().then(setDeployed, (e: Error) => setDeployed(e.message));
    if (DEV) console.info(`Clashy: device test wallet (EXPO_PUBLIC_CLASHY_DEV_WALLET=1) on ${NET.label}`);
  }, []);
  if (DEV && !IS_MAINNET) return <DeviceWallet>{children}</DeviceWallet>;
  if (Platform.OS !== 'android') {
    return <Setup error="Setup required: phone wallets connect through Mobile Wallet Adapter, which is Android-only. On iPhone, play at play.clashy.fun.">{children}</Setup>;
  }
  if (typeof deployed === 'string') return <Setup error={`Setup required: ${deployed}`}>{children}</Setup>;
  if (deployed === false) return <Setup error={`Setup required: Clashy isn't deployed on Solana mainnet yet (program ${PROGRAM_ID.toBase58()})`}>{children}</Setup>;
  if (deployed === null) return <WalletCtx.Provider value={{ status: 'loading', signer: null }}>{children}</WalletCtx.Provider>;
  return <MwaWallet>{children}</MwaWallet>;
}
