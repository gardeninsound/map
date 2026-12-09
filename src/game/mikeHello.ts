/**
 * Mike's hello when you arrive (pure, tested): he pops up beside your rabbit, says his line in a
 * bubble over his head, then blinks out. Nothing stops you walking: he's a greeting, not a dialog.
 */
import type { Vec } from '../city';

/** seconds the bubble shows */
export const HELLO_TIME = 5;
/** seconds he blinks before he's gone */
export const LEAVE_TIME = 0.6;
/** blinks per second while leaving */
const BLINK = 10;

export type MikeHelloPhase = 'away' | 'hello' | 'leaving';

export interface MikeHelloState {
  phase: MikeHelloPhase;
  /** seconds into the phase */
  t: number;
  pos: Vec;
}

export const newMikeHello = (): MikeHelloState => ({ phase: 'away', t: 0, pos: { x: 0, y: 0 } });

/** he appears at `at` and starts talking */
export function greet(s: MikeHelloState, at: Vec) {
  s.phase = 'hello';
  s.t = 0;
  s.pos = { ...at };
}

/** advance by `dt` seconds (only while you can walk: a dialog or scene on top holds him) */
export function mikeHelloTick(s: MikeHelloState, dt: number) {
  if (s.phase === 'away') return;
  s.t += dt;
  if (s.phase === 'hello' && s.t >= HELLO_TIME) {
    s.phase = 'leaving';
    s.t = 0;
  } else if (s.phase === 'leaving' && s.t >= LEAVE_TIME) {
    s.phase = 'away';
    s.t = 0;
  }
}

/** is he drawn this frame? (blinking while he leaves) */
export const mikeShown = (s: MikeHelloState) => s.phase === 'hello' || (s.phase === 'leaving' && Math.floor(s.t * BLINK) % 2 === 0);

/** is the bubble up? */
export const mikeTalking = (s: MikeHelloState) => s.phase === 'hello';
