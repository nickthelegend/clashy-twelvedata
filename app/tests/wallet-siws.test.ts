// MIT · Copyright (c) 2026 Nivesh Gajengi
// The phone-wallet sign-in (src/chain/walletSiws.ts): real ed25519 signatures from a generated Solana key, the wallet
// standard's message text, and the relay token a Seed Vault / Phantom / Solflare player sends instead of a Privy token.
// Run: node --test --experimental-strip-types tests/wallet-siws.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Buffer } from 'buffer';
import { ed25519 } from '@noble/curves/ed25519';
import { Keypair } from '@solana/web3.js';
import {
  SIWS_TTL_MS, buildSignInInput, createSignInMessageText, mwaChain, parseSignInMessageText, readRelayToken, relayToken, signatureFrom, verifySignIn,
} from '../src/chain/walletSiws.ts';

const kp = Keypair.generate();
const address = kp.publicKey.toBase58();
const sign = (m: Uint8Array) => ed25519.sign(m, kp.secretKey.slice(0, 32));
const utf8 = (s: string) => new Uint8Array(Buffer.from(s, 'utf8'));

test('the cluster follows the build: mainnet builds sign for solana:mainnet, the rest for devnet', () => {
  assert.equal(mwaChain(true), 'solana:mainnet');
  assert.equal(mwaChain(false), 'solana:devnet');
});

test('message text matches the wallet standard and parses back', () => {
  const input = { ...buildSignInInput('solana:devnet', new Date('2026-12-09T12:00:00Z'), 'abc123def456'), address };
  const text = createSignInMessageText(input);
  assert.equal(text, `play.clashy.fun wants you to sign in with your Solana account:\n${address}\n\n`
    + 'Sign in to Clashy. This signs a message, not a transaction: it costs nothing.\n\n'
    + 'URI: https://play.clashy.fun\nVersion: 1\nChain ID: solana:devnet\nNonce: abc123def456\n'
    + 'Issued At: 2026-12-09T12:00:00.000Z\nExpiration Time: 2026-12-10T12:00:00.000Z');
  const f = parseSignInMessageText(text)!;
  assert.equal(f.address, address);
  assert.equal(f.chainId, 'solana:devnet');
  assert.equal(f.nonce, 'abc123def456');
});

test('a signed sign-in round-trips as a relay token and verifies', () => {
  const input = { ...buildSignInInput('solana:devnet'), address };
  const msg = utf8(createSignInMessageText(input));
  const sig = sign(msg);
  assert.ok(verifySignIn({ address, signedMessage: msg, signature: sig }, { input }).ok);
  const r = readRelayToken(relayToken(msg, sig), { chainId: 'solana:devnet' });
  assert.ok(r.ok, r.ok ? '' : r.reason);
  assert.equal(r.address, address);
  assert.ok(r.expiresAt! > Date.now());
});

test('the relay token is refused when tampered, for the wrong chain, expired, or from another domain', () => {
  const input = { ...buildSignInInput('solana:devnet'), address };
  const msg = utf8(createSignInMessageText(input));
  const sig = sign(msg);
  const bad = new Uint8Array(sig); bad[0] ^= 1;
  assert.equal(readRelayToken(relayToken(msg, bad)).ok, false);
  const other = utf8(createSignInMessageText({ ...input, address: Keypair.generate().publicKey.toBase58() }));
  assert.equal(readRelayToken(relayToken(other, sign(other))).ok, false, 'signed by a key that is not the address in the text');
  assert.equal(readRelayToken(relayToken(msg, sig), { chainId: 'solana:mainnet' }).ok, false);
  assert.equal(readRelayToken(relayToken(msg, sig), { now: Date.now() + SIWS_TTL_MS + 1000 }).ok, false);
  const evil = utf8(createSignInMessageText({ ...input, domain: 'evil.example' }));
  assert.equal(readRelayToken(relayToken(evil, sign(evil))).ok, false);
  assert.equal(readRelayToken('eyJhbGciOi.privy.jwt').ok, false, 'a Privy JWT is not a SIWS token');
});

test('a nonce the app did not ask for is refused (replayed sign-in)', () => {
  const input = { ...buildSignInInput('solana:devnet'), address };
  const msg = utf8(createSignInMessageText(input));
  const v = verifySignIn({ address, signedMessage: msg, signature: sign(msg) }, { input: { ...input, nonce: 'fresh000nonce' } });
  assert.equal(v.ok, false);
});

test('signMessages results: bare signature, message+signature and signature+message all yield the signature', () => {
  const msg = utf8('hello clashy');
  const sig = sign(msg);
  for (const out of [sig, new Uint8Array([...msg, ...sig]), new Uint8Array([...sig, ...msg])]) {
    assert.deepEqual(signatureFrom(out, msg, address), sig);
  }
  assert.equal(signatureFrom(new Uint8Array(64), msg, address), null);
});
