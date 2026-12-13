// Deposit: the player's wallet address as a QR code a phone camera or a Solana wallet can read, plus the address to copy.
// The QR is a Solana Pay transfer request for USDC (`solana:<address>?spl-token=<mint>`), so a wallet that scans it opens
// a USDC send to this address. It is drawn as plain <Rect>s from the `qrcode` package's module matrix, so it renders the
// same on iOS, Android and web.
import { Image } from 'expo-image';
import QRC from 'qrcode';
import { useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import type { PublicKey } from '@solana/web3.js';
import { IS_LOCAL_NET, IS_MAINNET, USDC_MINT } from '@/chain/client';
import { Copy } from './icons';
import { ART, Btn, Txt } from './kit';
import { Sheet } from './sheet';
import { C } from './tokens';

export const depositUri = (owner: string) => `solana:${owner}?spl-token=${USDC_MINT.toBase58()}`;

/** A QR code of `value`: dark modules on white with the 4-module quiet zone scanners need. */
export function AddressQR({ value, size = 196 }: { value: string; size?: number }) {
  const m = useMemo(() => {
    try {
      const q = QRC.create(value, { errorCorrectionLevel: 'M' });
      return { n: q.modules.size, on: (r: number, c: number) => !!q.modules.get(r, c) };
    } catch {
      return null;
    }
  }, [value]);
  if (!m) return <Txt v="small" color={C.down}>Couldn&apos;t draw the QR code. Copy the address instead.</Txt>;
  const quiet = 4;
  const cells = m.n + quiet * 2;
  const rects = [];
  for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.on(r, c)) rects.push(<Rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1.02} height={1.02} fill="#0B0B10" />);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="QR code of your deposit address" style={{ width: size, height: size, borderRadius: 18, overflow: 'hidden', backgroundColor: '#fff' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${cells} ${cells}`}>
        <Rect x={0} y={0} width={cells} height={cells} fill="#fff" />
        {rects}
      </Svg>
    </View>
  );
}

/** The deposit sheet: QR, the address to copy, and which network and token it takes. */
export function DepositSheet({ open, onClose, me, onTestUsdc, testBusy }: { open: boolean; onClose: () => void; me?: PublicKey | null; onTestUsdc?: () => void; testBusy?: boolean }) {
  const [copied, setCopied] = useState(false);
  const addr = me?.toBase58();
  const copy = async () => {
    if (!addr) return;
    if (Platform.OS === 'web' && navigator.clipboard) await navigator.clipboard.writeText(addr);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const net = IS_MAINNET ? 'Solana' : IS_LOCAL_NET ? 'the local Solana fork' : 'Solana devnet';
  return (
    <Sheet open={open} onClose={onClose} title="Deposit USDC">
      {!addr ? <Txt v="small">Sign in first: your deposit address is your Clashy wallet.</Txt> : (
        <>
          <View style={{ alignItems: 'center', marginTop: 4 }}>
            <AddressQR value={depositUri(addr)} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, backgroundColor: C.s1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Image source={ART.logoUSDC} style={{ width: 18, height: 18, borderRadius: 9 }} contentFit="cover" />
              <Txt v="small" color={C.ink}>Only USDC on {net}</Txt>
            </View>
          </View>
          <Pressable onPress={copy} accessibilityRole="button" accessibilityLabel="Copy deposit address"
            style={{ marginTop: 14, backgroundColor: C.s2, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Txt v="label" style={{ flex: 1, minWidth: 0, wordBreak: 'break-all', lineHeight: 22 } as object}>{addr}</Txt>
            {copied ? <Txt v="small" color={C.up}>Copied</Txt> : <Copy color={C.brandSoft} />}
          </Pressable>
          <Btn title={copied ? 'Copied' : 'Copy address'} style={{ marginTop: 12 }} onPress={copy} />
          {onTestUsdc && !IS_MAINNET ? <Btn title={testBusy ? 'Adding…' : 'Get test USDC instead'} kind="ghost" style={{ marginTop: 8 }} disabled={testBusy} onPress={onTestUsdc} /> : null}
        </>
      )}
    </Sheet>
  );
}
