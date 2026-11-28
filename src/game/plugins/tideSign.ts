import { gridToCanvas, INK, now, type CityGame, type CityPlugin, type DrawContext, type PlacedLandmark, type Target, type Vec } from '../../city';
import { TIDE_SIGN_ON, tideTable } from '../../content/tides';
import { talk, type Action, type Actor } from '../actions';
import { clock, heightAt, signText, tidesOn } from '../tides';
import { drawTiny, tinyWidth } from '../tinyFont';

/** the tide table's face: a wave on a pink board */
function waveFace(): string | undefined {
  const g = [
    'kkkkkkkkkkkkkkkk',
    'kppppppppppppppk',
    'kppppppppppppppk',
    'kpppppbbbppppppk',
    'kppppbwwwbpppppk',
    'kpppbwbbbwbppppk',
    'kppbwbpppbwbpppk',
    'kpbwbpppppbbbpbk',
    'kbbbbbbbbbbbbbbk',
    'kbbbbbbbbbbbbbbk',
    'kbwbbbwbbbwbbbbk',
    'kbbbbbbbbbbbbbbk',
    'kbbbbbbbbbbbbbbk',
    'kbbbbbbbbbbbbbbk',
    'kbbbbbbbbbbbbbbk',
    'kkkkkkkkkkkkkkkk',
  ];
  try {
    return gridToCanvas(g, { k: INK, p: '#ff2e93', b: '#2f6fd8', w: '#f3efe4' }).toDataURL();
  } catch {
    return undefined; // no canvas (tests)
  }
}

const PINK = '#ff2e93';
const BLUE = '#3ad7ff';

/**
 * A neon sign on poles over the Alki bathhouse: how long until the next high or low tide, by
 * NOAA's predictions for Seattle (game/tides.ts, pure + tested), its time and height underneath,
 * and an arrow for whether the water's coming in or going out. It glows brighter after dark and
 * flickers now and then, as neon does. At the door, {A} (target `tides`) reads today's tide table.
 */
export class TideSign implements CityPlugin, Actor {
  lm: PlacedLandmark | null = null;
  door: Vec = { x: 0, y: 0 };
  private face: string | undefined;

  attach(game: CityGame) {
    this.lm = game.world.landmarks.find((l) => l.id === TIDE_SIGN_ON) ?? null;
    if (this.lm) this.door = game.besideRoad({ x: this.lm.x + this.lm.w / 2, y: this.lm.y + this.lm.h + 0.6 });
  }

  targets(): Target[] {
    return this.lm ? [{ key: 'tides', kind: 'tides', x: this.door.x, y: this.door.y, label: tideTable.label }] : [];
  }

  act(t: Target): Action | null {
    if (t.kind !== 'tides') return null;
    const day = tidesOn(now());
    if (!day.length) return talk(tideTable.title, [tideTable.none]);
    const rows = day.map((x) => `${x.high ? 'High' : 'Low'}  ${clock(x.at)}  ${x.feet.toFixed(1)} ft`);
    const portrait = (this.face ??= waveFace());
    return talk(tideTable.title, [tideTable.heading, rows.join(' · '), tideTable.credit], portrait ? { portrait } : {});
  }

  draw(d: DrawContext) {
    const lm = this.lm;
    if (!lm) return;
    const top = d.toScreen({ x: lm.x + lm.w / 2, y: lm.y });
    if (!d.onScreen(top, 120)) return;
    const t = now();
    const sign = signText(t);
    if (!sign) return;
    const h0 = heightAt(t), h1 = heightAt(t + 10 * 60000);
    const rising = h0 !== null && h1 !== null && h1 > h0;
    const { ctx, time } = d;
    const hour = new Date(t).getHours();
    const dark = hour < 7 || hour >= 17;
    // now and then a letter buzzes off for a blink
    const flicker = time % 7.3 < 0.12;
    d.push({
      y: lm.y + lm.h,
      draw: () => {
        const small = `${sign.small} ${rising ? 'COMING IN' : 'GOING OUT'}`;
        const w = Math.max(tinyWidth(sign.line) + 12, tinyWidth(small) + 6);
        const x0 = Math.round(top.x - w / 2), y0 = Math.round(top.y - 22);
        // poles down to the roof
        ctx.fillStyle = INK;
        ctx.fillRect(x0 + 4, y0 + 17, 1, 9);
        ctx.fillRect(x0 + w - 5, y0 + 17, 1, 9);
        // the dark board in its frame
        ctx.fillRect(x0 - 1, y0 - 1, w + 2, 19);
        ctx.fillStyle = '#1a1424';
        ctx.fillRect(x0, y0, w, 17);
        // the tubes: a soft glow round each letter, brighter after dark, then the bright line
        const neon = (text: string, x: number, y: number, color: string, glow: string) => {
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawTiny(ctx, text, x + dx, y + dy, glow);
          drawTiny(ctx, text, x, y, color);
        };
        const pinkGlow = dark ? 'rgba(255,46,147,0.45)' : 'rgba(255,46,147,0.2)';
        const blueGlow = dark ? 'rgba(58,215,255,0.4)' : 'rgba(58,215,255,0.18)';
        neon(sign.line, x0 + 9, y0 + 3, flicker ? '#7a2a52' : PINK, flicker ? 'transparent' : pinkGlow);
        neon(small, Math.round(top.x - tinyWidth(small) / 2), y0 + 10, BLUE, blueGlow);
        // the arrow: water coming in (up) or going out (down)
        ctx.fillStyle = BLUE;
        const ax = x0 + 4, ay = y0 + 3;
        if (rising) {
          ctx.fillRect(ax, ay, 1, 1);
          ctx.fillRect(ax - 1, ay + 1, 3, 1);
          ctx.fillRect(ax, ay + 2, 1, 3);
        } else {
          ctx.fillRect(ax, ay, 1, 3);
          ctx.fillRect(ax - 1, ay + 3, 3, 1);
          ctx.fillRect(ax, ay + 4, 1, 1);
        }
      },
    });
  }
}
