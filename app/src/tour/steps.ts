// The tours' steps (Nov 20; cut Dec 9). Each step lights one thing on the real screen with a one-line slogan and one
// line on what to do with it; Clashy Bot says them. The first-run tour ("main") is five cards: the clash, free practice
// and squads. Inner screens and games keep their short tours (screens.ts, games.ts), but those only play when asked
// (the "?" chip on a screen), never by themselves.
//
// A step's `target` is a TourTarget id; `alts` are other things to light (with their own words) when it isn't on
// screen, e.g. the Sign in button for someone signed out. A step whose thing is nowhere on screen is passed over. A step
// with no target is a full-screen card (the welcome and the finale).
import { GAME_TOURS } from './games';
import { SCREEN_TOURS } from './screens';

export type TourAlt = { target: string; title: string; body: string };
export type TourStep = {
  target?: string;
  alts?: TourAlt[];
  /** Main tour only: the tab the step runs on; the tour moves there first. */
  route?: string;
  /** Main tour only: the chapter shown on the card. */
  chapter?: string;
  title: string;
  body: string;
  /** The corner radius of the lit area, to match the thing. */
  radius?: number;
  /** A full-screen card's buttons. */
  cta?: string;
  skip?: string;
  /** The finale's button goes here. */
  ctaTo?: string;
};

export const CHAPTERS = ['Home', 'Chats', 'Play', 'Squads', 'You'] as const;

const MAIN: TourStep[] = [
  { title: 'Welcome to the arena.', body: 'Three quick stops, the fight first.', cta: 'Show me around', skip: 'Skip' },

  { route: '/arena', chapter: 'Play', target: 'arena-clash', radius: 30, title: '1v1. Best call takes the pot.', body: 'One coin, two sealed calls, 60 seconds.' },
  { route: '/arena', chapter: 'Play', target: 'arena-practice', radius: 26, title: 'Free practice.', body: 'Clash Clashy Bot on live prices. No sign-in needed.' },
  { route: '/arena', chapter: 'Squads', target: 'tab-squads', radius: 18, title: 'Stronger together.', body: 'Join a squad, pool a chest, go to war.' },

  { title: "You're ready.", body: 'Your first rival is one tap away.', cta: "Let's clash", ctaTo: '/clash', skip: 'Look around' },
];

export const TOURS: Record<string, TourStep[]> = { main: MAIN, ...SCREEN_TOURS, ...GAME_TOURS };
