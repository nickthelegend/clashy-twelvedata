// What the app calls money, from one place. Only a real-money build (mainnet with EXPO_PUBLIC_CLASHY_REAL_MONEY=1,
// Nick's switch) says "real money"; the beta says what it is: on-chain play with devnet test USDC, or free practice.
import { IS_MAINNET, REAL_MONEY } from '@/chain/client';

export const MONEY = REAL_MONEY ? {
  /** The heading over the on-chain modes in the game picker. */
  onchain: 'Real money',
  /** The short name of the money on-chain modes use. */
  usdc: 'USDC',
  signInToPlay: 'Sign in to play for real',
  nameToPlay: 'Pick a name to play for real',
  minOnchain: (min: number) => `Real money from $${min}`,
  playReal: 'Clash for real',
  depositHint: 'Deposit USDC to start clashing for real.',
} : {
  onchain: IS_MAINNET ? 'On-chain' : 'On-chain · test USDC',
  usdc: IS_MAINNET ? 'USDC' : 'test USDC',
  signInToPlay: IS_MAINNET ? 'Sign in to play on-chain' : 'Sign in to play on-chain (test USDC)',
  nameToPlay: 'Pick a name to play on-chain',
  minOnchain: (min: number) => `On-chain from $${min}`,
  playReal: 'Clash a real player',
  depositHint: IS_MAINNET ? 'Practice is free. On-chain clashes open later.' : 'Free test USDC on devnet. No real money.',
};

/** An on-chain amount with its unit: "5.00 test USDC" on devnet, "5.00 USDC" on mainnet. */
export const usdcAmt = (n: number, dp = 2) => `${n.toFixed(dp)} ${MONEY.usdc}`;
/** A stake or entry in short copy: "$5" in a real-money build, "5 test USDC" on devnet, "5 USDC" on mainnet. */
export const stakeAmt = (n: number) => (REAL_MONEY ? `$${n}` : `${n} ${MONEY.usdc}`);
/** The chip label for a stake: "$5" in a real-money build, a bare "5" otherwise (the row's heading names the unit). */
export const stakeChip = (n: number) => (REAL_MONEY ? `$${n}` : `${n}`);
