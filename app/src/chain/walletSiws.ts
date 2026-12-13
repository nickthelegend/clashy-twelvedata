// MIT · Copyright (c) 2026 Nivesh Gajengi
// Sign In With Solana (SIWS) for phone wallets (Mobile Wallet Adapter: Seed Vault, Phantom, Solflare).
// Pure: no React Native imports, so it is unit-tested in Node (tests/wallet-siws.test.ts).
//
// Why: the sponsor relay pays fees only for a signed-in player. Privy players send a Privy access token; a wallet-app
// player has no Privy account, so the wallet signs one SIWS message instead (no transaction, no cost) and the app sends
//   Authorization: Bearer siws.<base64url(signed message bytes)>.<base64url(ed25519 signature)>
// The relay can check it with no state: the signature against the address in the message, the domain, the chain, and
// the expiry. The message format is the wallet standard's (createSignInMessageText), byte for byte.
import { Buffer } from 'buffer';
import { ed25519 } from '@noble/curves/ed25519';
import { PublicKey } from '@solana/web3.js';

export const SIWS_DOMAIN = 'play.clashy.fun';
export const SIWS_URI = 'https://play.clashy.fun';
export const SIWS_STATEMENT = 'Sign in to Clashy. This signs a message, not a transaction: it costs nothing.';
/** How long a relay sign-in lasts before the wallet is asked again. */
export const SIWS_TTL_MS = 24 * 3600_000;
/** How far the signed Issued At may be from this device's clock. */
export const SIWS_SKEW_MS = 10 * 60_000;

export type SignInInput = {
  domain: string;
  address?: string;
  statement?: string;
  uri?: string;
  version?: string;
  chainId?: string;
  nonce?: string;
  issuedAt?: string;
  expirationTime?: string;
};

/** The MWA chain id for this build's cluster: mainnet builds sign for solana:mainnet, everything else for devnet. */
export const mwaChain = (mainnet: boolean) => (mainnet ? 'solana:mainnet' : 'solana:devnet');

export function makeNonce(): string {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildSignInInput(chainId: string, now = new Date(), nonce = makeNonce()): SignInInput {
  return {
    domain: SIWS_DOMAIN,
    statement: SIWS_STATEMENT,
    uri: SIWS_URI,
    version: '1',
    chainId,
    nonce,
    issuedAt: now.toISOString(),
    expirationTime: new Date(now.getTime() + SIWS_TTL_MS).toISOString(),
  };
}

/** The wallet standard's message text (what Seed Vault, Phantom and Solflare build from the same fields). */
export function createSignInMessageText(input: SignInInput & { address: string }): string {
  let message = `${input.domain} wants you to sign in with your Solana account:\n${input.address}`;
  if (input.statement) message += `\n\n${input.statement}`;
  const fields: string[] = [];
  if (input.uri) fields.push(`URI: ${input.uri}`);
  if (input.version) fields.push(`Version: ${input.version}`);
  if (input.chainId) fields.push(`Chain ID: ${input.chainId}`);
  if (input.nonce) fields.push(`Nonce: ${input.nonce}`);
  if (input.issuedAt) fields.push(`Issued At: ${input.issuedAt}`);
  if (input.expirationTime) fields.push(`Expiration Time: ${input.expirationTime}`);
  if (fields.length) message += `\n\n${fields.join('\n')}`;
  return message;
}

// numbered groups, not named ones: older Hermes builds lack named groups
const MESSAGE = new RegExp(
  '^([^\\n]+?) wants you to sign in with your Solana account:\\n'
  + '([^\\n]+)(?:\\n|$)'
  + '(?:\\n([\\S\\s]*?)(?:\\n|$))??'
  + '(?:\\nURI: ([^\\n]+))?'
  + '(?:\\nVersion: ([^\\n]+))?'
  + '(?:\\nChain ID: ([^\\n]+))?'
  + '(?:\\nNonce: ([^\\n]+))?'
  + '(?:\\nIssued At: ([^\\n]+))?'
  + '(?:\\nExpiration Time: ([^\\n]+))?'
  + '(?:\\nNot Before: ([^\\n]+))?'
  + '(?:\\nRequest ID: ([^\\n]+))?'
  + '(?:\\nResources:((?:\\n- [^\\n]+)*))?'
  + '\\n*$',
);

export function parseSignInMessageText(text: string): (SignInInput & { address: string }) | null {
  const m = MESSAGE.exec(text);
  if (!m) return null;
  return { domain: m[1], address: m[2], statement: m[3], uri: m[4], version: m[5], chainId: m[6], nonce: m[7], issuedAt: m[8], expirationTime: m[9] };
}

export type SignInOutput = { address: string; signedMessage: Uint8Array; signature: Uint8Array };
export type VerifyResult = { ok: true; fields: SignInInput & { address: string } } | { ok: false; reason: string };

/** Accept a sign-in only if the signature verifies for the address and the text is the one asked for. With no
 *  `input` (the relay's case) it checks domain, chain and expiry only. */
export function verifySignIn(out: SignInOutput, opts: { input?: SignInInput; chainId?: string; now?: number } = {}): VerifyResult {
  const now = opts.now ?? Date.now();
  let pk: Uint8Array;
  try { pk = new PublicKey(out.address).toBytes(); } catch { return { ok: false, reason: 'bad address' }; }
  if (out.signature.length !== 64) return { ok: false, reason: 'bad signature length' };
  let sigOk = false;
  try { sigOk = ed25519.verify(out.signature, out.signedMessage, pk); } catch { sigOk = false; }
  if (!sigOk) return { ok: false, reason: 'signature does not verify' };
  // Buffer, not TextDecoder: Hermes does not ship TextDecoder
  const f = parseSignInMessageText(Buffer.from(out.signedMessage).toString('utf8'));
  if (!f) return { ok: false, reason: 'not a Sign In With Solana message' };
  if (f.domain !== SIWS_DOMAIN) return { ok: false, reason: `domain mismatch (${f.domain})` };
  if (f.address !== out.address) return { ok: false, reason: 'address mismatch' };
  const chainId = opts.input?.chainId ?? opts.chainId;
  if (chainId && f.chainId !== chainId) return { ok: false, reason: `chain mismatch (${f.chainId ?? 'none'})` };
  const { input } = opts;
  if (input) {
    if (!input.nonce || f.nonce !== input.nonce) return { ok: false, reason: 'nonce mismatch' };
    if (input.statement !== undefined && f.statement !== input.statement) return { ok: false, reason: 'statement mismatch' };
    if (input.uri !== undefined && f.uri !== input.uri) return { ok: false, reason: 'uri mismatch' };
  }
  const issued = f.issuedAt ? Date.parse(f.issuedAt) : NaN;
  if (!Number.isFinite(issued) || issued - now > SIWS_SKEW_MS || now - issued > SIWS_TTL_MS + SIWS_SKEW_MS) return { ok: false, reason: 'stale or future Issued At' };
  const exp = f.expirationTime ? Date.parse(f.expirationTime) : issued + SIWS_TTL_MS;
  if (!Number.isFinite(exp) || exp <= now) return { ok: false, reason: 'expired' };
  return { ok: true, fields: f };
}

const b64url = (b: Uint8Array) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => new Uint8Array(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));

/** The bearer token the sponsor relay reads for a wallet-app player. */
export const relayToken = (signedMessage: Uint8Array, signature: Uint8Array) => `siws.${b64url(signedMessage)}.${b64url(signature)}`;

/** Parse and verify a relay token (what the relay does; also used by the app to check its cached token). */
export function readRelayToken(token: string, opts: { chainId?: string; now?: number } = {}): VerifyResult & { address?: string; expiresAt?: number } {
  const [tag, msg, sig] = token.split('.');
  if (tag !== 'siws' || !msg || !sig) return { ok: false, reason: 'not a SIWS token' };
  const signedMessage = unb64url(msg);
  const f = parseSignInMessageText(Buffer.from(signedMessage).toString('utf8'));
  if (!f) return { ok: false, reason: 'not a Sign In With Solana message' };
  const v = verifySignIn({ address: f.address, signedMessage, signature: unb64url(sig) }, opts);
  if (!v.ok) return v;
  const expiresAt = f.expirationTime ? Date.parse(f.expirationTime) : Date.parse(f.issuedAt ?? '') + SIWS_TTL_MS;
  return { ...v, address: f.address, expiresAt };
}

/** A wallet's signMessages result: some wallets return the 64-byte signature, some message+signature or
 *  signature+message. Returns the signature that verifies, or null. */
export function signatureFrom(signed: Uint8Array, message: Uint8Array, address: string): Uint8Array | null {
  const pk = new PublicKey(address).toBytes();
  const options = signed.length === 64 ? [signed] : [signed.slice(-64), signed.slice(0, 64)];
  for (const s of options) {
    try { if (ed25519.verify(s, message, pk)) return s; } catch { /* try the other end */ }
  }
  return null;
}
