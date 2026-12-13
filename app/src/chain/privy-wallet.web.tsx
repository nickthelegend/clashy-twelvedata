// Web sign-in, the heavy half (Dec 10): Privy's provider and the bridge that turns its hooks into Clashy's WalletState.
// Privy and its dependencies (viem, WalletConnect, its UI kits) are several megabytes of script, so wallet.web.tsx
// loads this file with a dynamic import after the first paint, and mounts it beside the app rather than around it:
// the screens render at once from the shared wallet context, and nothing remounts when Privy arrives.
import { useEffect, useMemo } from 'react';
import { PrivyProvider, usePrivy } from '@privy-io/react-auth';
import { useExportWallet, useFundWallet, useSignMessage, useSignTransaction, useWallets } from '@privy-io/react-auth/solana';
import { createSolanaRpc, createSolanaRpcSubscriptions } from '@solana/kit';
import { NET, PublicKey, REAL_MONEY, type WalletSigner } from './client';
import { Transaction, VersionedTransaction } from '@solana/web3.js';
import type { WalletState } from './walletCore';

function Bridge({ onState }: { onState: (s: WalletState) => void }) {
  const { ready, authenticated, user, login, logout, getAccessToken } = usePrivy();
  const { exportWallet } = useExportWallet();
  const { fundWallet } = useFundWallet();
  const { wallets, ready: walletsReady } = useWallets();
  const { signTransaction } = useSignTransaction();
  const { signMessage } = useSignMessage();
  // the embedded Solana wallet Privy made for this user, read off the account (never a browser extension's wallet)
  const address = user?.linkedAccounts.find(
    (a) => a.type === 'wallet' && (a as { chainType?: string }).chainType === 'solana' && (a as { walletClientType?: string }).walletClientType === 'privy',
  ) as { address?: string } | undefined;
  const wallet = address?.address ? wallets.find((w) => w.address === address.address) : undefined;

  const state = useMemo<WalletState>(() => {
    if (!ready) return { status: 'loading', signer: null };
    if (!authenticated || !user) return { status: 'out', signer: null, login, signInHint: 'Email or Google' };
    if (!wallet) return { status: walletsReady ? 'creating' : 'loading', signer: null, logout };
    const signer: WalletSigner = {
      publicKey: new PublicKey(wallet.address),
      kind: 'privy',
      label: user.email?.address ?? user.google?.email ?? 'Privy wallet',
      signTransaction: async (tx) => {
        const bytes = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
        const { signedTransaction } = await signTransaction({ transaction: new Uint8Array(bytes), wallet });
        return Transaction.from(signedTransaction);
      },
      signVersioned: async (tx) => {
        const { signedTransaction } = await signTransaction({ transaction: tx.serialize(), wallet });
        return VersionedTransaction.deserialize(signedTransaction);
      },
      signMessage: async (message) => (await signMessage({ message, wallet })).signature,
      authToken: () => getAccessToken(),
    };
    // buying USDC only makes sense where it is real: the local fork's USDC comes from the faucet instead
    // buying USDC (real money) only on a real-money mainnet build; never in the practice beta or on devnet
    const addFunds = !REAL_MONEY ? undefined : () => { fundWallet({ address: wallet.address, options: { chain: 'solana:mainnet', asset: 'USDC' } }).catch(() => {}); };
    return { status: 'in', signer, logout, addFunds, exportKey: () => { exportWallet({ address: wallet.address }).catch(() => {}); } };
  }, [ready, authenticated, user, wallet, walletsReady, login, logout, signTransaction, signMessage, getAccessToken, exportWallet, fundWallet]);
  useEffect(() => { onState(state); }, [state, onState]);
  return null;
}


/** Privy, mounted with no children: it draws its own sign-in sheet, and reports the wallet through `onState`. */
export default function PrivyWallet({ appId, onState }: { appId: string; onState: (s: WalletState) => void }) {
  const ws = NET.base.replace(/^http/, 'ws').replace(/:(\d+)$/, (_, p) => `:${Number(p) + 1}`);
  return (
    <PrivyProvider
      appId={appId}
      config={{
        loginMethods: ['email', 'google'],
        embeddedWallets: { ethereum: { createOnLogin: 'off' }, solana: { createOnLogin: 'all-users' }, showWalletUIs: false },
        appearance: {
          theme: 'dark',
          accentColor: '#AB9FF2',
          walletChainType: 'solana-only',
          landingHeader: 'Sign in to Clashy',
          loginMessage: REAL_MONEY ? '18+ only. By signing in you agree to the Terms. No SOL, no seed phrase: fees are on us.' : '18+ only. By signing in you agree to the Terms. Free to play on practice money.',
        },
        // the cluster this build settles on (the local fork serves mainnet's USDC address)
        solana: { rpcs: { 'solana:mainnet': { rpc: createSolanaRpc(NET.base), rpcSubscriptions: createSolanaRpcSubscriptions(ws) } } },
      }}
    >
      <Bridge onState={onState} />
    </PrivyProvider>
  );
}
