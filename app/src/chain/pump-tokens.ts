export const isPump = (t: { name: string; symbol: string; launchpad?: string }) => t.launchpad === 'pump.fun';
/** pump.fun names are user-chosen: slurs and sexual names stay out of a product anyone can open. */
const BLOCKED = /n[i1!]gg|f[a@]gg?[o0]t|retard|k[i1]ke|ch[i1]nk|tr[a@]nn|whore|sl[u*]t|t[i1]tt|boob|cum\b|porn|nsfw|pussy|d[i1]ck|cock|anal\b|hitler|nazi|rape/i;
export const clean = (t: { name: string; symbol: string; launchpad?: string }) => !BLOCKED.test(`${t.name} ${t.symbol}`);
