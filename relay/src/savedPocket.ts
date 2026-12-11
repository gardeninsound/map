import { DurableObject } from 'cloudflare:workers';
import { mergePockets, newerLook, type Pocket, type SavedLook } from './saves';

/**
 * One saved pocket, one Durable Object per save code (`idFromName('<appId>/<code>')`): the pocket, your rabbit's
 * look, and when it last changed. Saving merges (src/saves.ts), so nothing is ever lost.
 */
export class SavedPocket extends DurableObject {
  async read(): Promise<Pocket | null> {
    return (await this.ctx.storage.get<Pocket>('pocket')) ?? null;
  }

  async look(): Promise<SavedLook | null> {
    return (await this.ctx.storage.get<SavedLook>('look')) ?? null;
  }

  /** merge a pocket in (or start this save with it) and return the whole pocket */
  async merge(p: Pocket): Promise<Pocket> {
    const merged = mergePockets((await this.read()) ?? {}, p);
    await this.ctx.storage.put('pocket', merged);
    await this.ctx.storage.put('updated_at', new Date().toISOString());
    return merged;
  }

  /** keep whichever look was picked last, and return it */
  async mergeLook(l: SavedLook | null): Promise<SavedLook | null> {
    const had = await this.look();
    const kept = newerLook(had, l);
    if (kept && kept !== had) await this.ctx.storage.put('look', kept);
    return kept;
  }
}
