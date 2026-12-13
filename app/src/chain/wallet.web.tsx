// Web: Privy (loaded after the first paint: privy-wallet.web.tsx). Email or Google sign-in; Privy makes the player's Solana wallet on first login and signs silently inside
// its own frame (the key never reaches this app). The wallet only ever holds USDC: the sponsor relay pays fees and rent.
// EXPO_PUBLIC_CLASHY_DEV_WALLET=1 swaps Privy for a device test key (automated browser tests on the local stack).
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { IS_MAINNET, PROGRAM_ID, programDeployed } from './client';
import { DeviceWallet, WalletCtx, useWallet, type WalletState } from './walletCore';

export { useWallet };
const APP_ID = process.env.EXPO_PUBLIC_PRIVY_APP_ID;
const DEV = process.env.EXPO_PUBLIC_CLASHY_DEV_WALLET === '1';
type PrivyWalletT = ComponentType<{ appId: string; onState: (s: WalletState) => void }>;

function Missing({ children, error = 'Setup required: EXPO_PUBLIC_PRIVY_APP_ID (the Clashy app in the Privy dashboard)' }: { children: ReactNode; error?: string }) {
  const value: WalletState = { status: 'setup', signer: null, error };
  return <WalletCtx.Provider value={value}>{children}</WalletCtx.Provider>;
}

export function ClashyWallet({ children }: { children: ReactNode }) {
  // a mainnet build is live before the mainnet deploy: until the program exists there, every wallet screen says so
  const [deployed, setDeployed] = useState<boolean | string | null>(IS_MAINNET ? null : true);
  // the wallet reads as loading until Privy reports (server render and first paint: Privy needs the browser)
  const [state, setState] = useState<WalletState>({ status: 'loading', signer: null });
  // Privy's code, fetched after the first paint (privy-wallet.web.tsx), so the first screen never waits for it.
  // Rendering it in Expo's server render throws, so it is only ever loaded in the browser, after hydration.
  const [Privy, setPrivy] = useState<PrivyWalletT | null>(null);
  const [loadErr, setLoadErr] = useState<string>();
  useEffect(() => {
    if (IS_MAINNET) programDeployed().then(setDeployed, (e: Error) => setDeployed(e.message));
    if (DEV) console.info('Clashy: device test wallet (EXPO_PUBLIC_CLASHY_DEV_WALLET=1)');
  }, []);
  useEffect(() => {
    if (DEV || !APP_ID || deployed !== true || Privy) return;
    let alive = true;
    const load = () => import('./privy-wallet.web')
      .then((m) => { if (alive) setPrivy(() => m.default); })
      .catch((e: Error) => { if (alive) setLoadErr(`Sign-in didn't load: ${e.message}. Reload the page to try again.`); });
    // after the first screen has painted: when the browser is idle, or within 1.5 s at the latest
    const ric = (globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const h = ric ? ric(() => void load(), { timeout: 1500 }) : setTimeout(() => void load(), 600);
    return () => {
      alive = false;
      const cic = (globalThis as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(h as number); else clearTimeout(h as ReturnType<typeof setTimeout>);
    };
  }, [deployed, Privy]);
  if (DEV) return <DeviceWallet>{children}</DeviceWallet>;
  if (!APP_ID) return <Missing>{children}</Missing>;
  if (typeof deployed === 'string') return <Missing error={`Setup required: ${deployed}`}>{children}</Missing>;
  if (deployed === false) return <Missing error={`Setup required: Clashy isn't deployed on Solana mainnet yet (program ${PROGRAM_ID.toBase58()})`}>{children}</Missing>;
  if (loadErr) return <WalletCtx.Provider value={{ status: 'error', signer: null, error: loadErr }}>{children}</WalletCtx.Provider>;
  return (
    <>
      <WalletCtx.Provider value={state}>{children}</WalletCtx.Provider>
      {Privy ? <Privy appId={APP_ID} onState={setState} /> : null}
    </>
  );
}
