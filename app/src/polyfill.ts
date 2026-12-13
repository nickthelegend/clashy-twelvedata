// Web Crypto on phones (Nov 27). Hermes has neither crypto.getRandomValues (the device test wallet's Keypair.generate
// and every 32-byte random secret) nor crypto.subtle.digest (the sealed pick's SHA-256 commitment). expo-crypto provides
// both from the OS's secure random source and hashing. Loaded by index.js before anything imports @solana/web3.js,
// whose crypto helpers capture globalThis.crypto when they load. The web build keeps the browser's own Web Crypto.
//
// Buffer.subarray on phones (Dec 12). Hermes ignores Symbol.species, so the `buffer` package's Buffer#subarray (inherited
// from Uint8Array) returns a plain Uint8Array with no .equals(). Anchor's account decoder calls
// data.subarray(0, 8).equals(discriminator), so every Anchor account read (open clashes, the fee) failed on iPhone with
// "undefined is not a function". This keeps subarray returning a Buffer, as browsers already do.
import { Buffer } from 'buffer';
import * as ExpoCrypto from 'expo-crypto';
import { Platform } from 'react-native';

if (Platform.OS !== 'web') {
  const sub = Uint8Array.prototype.subarray;
  Buffer.prototype.subarray = function subarray(this: Buffer, begin?: number, end?: number) {
    return Object.setPrototypeOf(sub.call(this, begin, end), Buffer.prototype) as Buffer;
  } as typeof Buffer.prototype.subarray;

  const g = globalThis as unknown as { crypto?: Record<string, unknown> };
  const c = (g.crypto ??= {});
  if (typeof c.getRandomValues !== 'function') {
    c.getRandomValues = <T extends ArrayBufferView>(a: T) => ExpoCrypto.getRandomValues(a as unknown as Uint8Array) as unknown as T;
  }
  if (!c.subtle) {
    c.subtle = {
      digest: async (alg: string | { name: string }, data: ArrayBuffer | ArrayBufferView) => {
        const name = typeof alg === 'string' ? alg : alg.name;
        if (name.toUpperCase() !== 'SHA-256') throw new Error(`crypto.subtle.digest: only SHA-256 on phones, not ${name}`);
        const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, bytes as Uint8Array<ArrayBuffer>);
      },
    };
  }
}
