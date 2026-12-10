import { DurableObject } from 'cloudflare:workers';
import { mergePockets, type Pocket } from './saves';

/**
 * One saved pocket, one Durable Object per save code (`idFromName('<appId>/<code>')`): the pocket and when it
 * last changed. Saving merges (src/saves.ts), so nothing is ever lost.
 */
export class SavedPocket extends DurableObject {
  async read(): Promise<Pocket | null> {
    return (await this.ctx.storage.get<Pocket>('pocket')) ?? null;
  }

  /** merge a pocket in (or start this save with it) and return the whole pocket */
  async merge(p: Pocket): Promise<Pocket> {
    const merged = mergePockets((await this.read()) ?? {}, p);
    await this.ctx.storage.put('pocket', merged);
    await this.ctx.storage.put('updated_at', new Date().toISOString());
    return merged;
  }
}
