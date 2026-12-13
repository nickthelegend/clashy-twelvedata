// MIT · Copyright (c) 2026 Nivesh Gajengi
// Mainnet Lite signing, shared by the Lite screen and the squad screen's mainnet copies: the player's own wallet signs
// the server's unsigned transaction (legacy or v0) or a plain vote message; nothing here holds a key.
import { Buffer } from 'buffer';
import { utils } from '@coral-xyz/anchor';
import { Transaction, VersionedTransaction } from '@solana/web3.js';
import type { WalletSigner } from './client';
import { liteApi, voteMessage, type LiteSquadInput } from './mainnet-lite';

/** Signs the server's unsigned transaction with the player's wallet; forwards it to the server's cluster unless asked not to. */
export async function signAndSend(signer: WalletSigner, b64: string, forward = true): Promise<string> {
  const vt = VersionedTransaction.deserialize(Buffer.from(b64, 'base64'));
  const raw = vt.version === 'legacy'
    ? (await signer.signTransaction(Transaction.from(Buffer.from(b64, 'base64')))).serialize({ requireAllSignatures: false })
    : (await signer.signVersioned(vt)).serialize();
  const tx = Buffer.from(raw).toString('base64');
  if (!forward) return tx;
  return (await liteApi<{ signature: string }>('POST', '/lite/send', { tx })).signature;
}

/** A leg is recorded once the cluster has confirmed it: retry while the server can't find it yet. */
export async function record<T>(path: string, body: object): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await liteApi<T>('POST', path, body); } catch (e) {
      if ((e as { code?: string }).code !== 'not-found' || i >= 20) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

/** A squad vote: the member's wallet signs the call's exact text (no transaction, no fee). */
export async function signVote(signer: WalletSigner, call: LiteSquadInput, vote: 'yes' | 'no') {
  if (!signer.signMessage) throw new Error("This wallet can't sign a message here. Sign in with Privy or a wallet app.");
  const sig = await signer.signMessage(new Uint8Array(Buffer.from(voteMessage(call, vote), 'utf8')));
  return { wallet: signer.publicKey.toBase58(), vote, signature: utils.bytes.bs58.encode(sig) };
}
