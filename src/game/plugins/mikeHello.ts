import type { CityGame, CityPlugin, DrawContext } from '../../city';
import { INK } from '../../city';
import { welcome } from '../../content/locations';
import { sounds } from '../../ui/sounds';
import { greet, mikeHelloTick, mikeShown, mikeTalking, newMikeHello } from '../mikeHello';
import { buildMike } from '../sprites';
import { drawSpeech } from '../tinyFont';

/**
 * Mike says hello when you press start: he pops up beside your rabbit with his line in a bubble,
 * then blinks out (state in game/mikeHello.ts, words in content/locations.ts). You can walk the
 * whole time. Links that drop you somewhere (`?at=`, `?open=`) skip him; only the title screen greets.
 */
export class MikeHello implements CityPlugin {
  state = newMikeHello();
  private game: CityGame | null = null;
  /** drawn on first use (so the plugin can be set up without a canvas, as in tests) */
  private sprites: HTMLCanvasElement[] | null = null;

  attach(game: CityGame) {
    this.game = game;
  }

  /** pop up beside the rabbit, a step to its right and a little ahead, so his bubble sits clear of the
   *  '…' over whatever's nearby */
  greet() {
    const g = this.game;
    if (!g) return;
    const p = g.player.pos;
    greet(this.state, g.world.nearestWalkable(p.x + 1.4, p.y - 0.9));
    sounds.pop();
  }

  update(dt: number, game: CityGame) {
    if (!game.paused) mikeHelloTick(this.state, dt);
  }

  draw(d: DrawContext) {
    const s = this.state;
    if (!mikeShown(s)) return;
    const p = d.toScreen(s.pos);
    if (!d.onScreen(p)) return;
    const { ctx, time } = d;
    const frames = (this.sprites ??= buildMike());
    d.push({
      y: s.pos.y,
      draw: () => {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fillRect(p.x - 5, p.y + 1, 10, 2);
        ctx.drawImage(frames[Math.floor(time * 2) % 2]!, p.x - 8, p.y - 15);
      },
    });
    // his bubble over everything (banners, signs), so it's never cut off
    if (mikeTalking(s)) d.push({ y: Infinity, draw: () => drawSpeech(ctx, p.x, p.y - 16, welcome, INK) });
  }
}
