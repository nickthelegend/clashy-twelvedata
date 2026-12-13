// Practice games run on price moves scaled far past what any venue allows. Above 50× that is a game multiplier, not
// leverage: only 50× and under is ever called leverage in the app (real perps clashes follow venue and regional caps).
export const MAX_LEVERAGE_WORD = 50;
export const levWord = (x: number) => (x > MAX_LEVERAGE_WORD ? 'multiplier' : 'leverage');
export const LevWord = (x: number) => (x > MAX_LEVERAGE_WORD ? 'Multiplier' : 'Leverage');
