import { DurableObject } from 'cloudflare:workers';
import { EMPTY_BOARD, type Board, type Notice } from './board';
import type { Switch } from './switches';

/**
 * The notice board's storage, one Durable Object per app (`idFromName(appId)`): the list of notices
 * Mike and Jim wrote on /admin/ (src/board.ts), the switches beside them (src/switches.ts), who saved it last
 * and when. Small: at most 30 notices and 40 switches.
 */
export class NoticeBoard extends DurableObject {
  async read(): Promise<Board> {
    return { ...EMPTY_BOARD, ...(await this.ctx.storage.get<Board>('board')) };
  }

  /** replace the whole board (already checked by normalizeBoard / normalizeSwitches) */
  async write(notices: Notice[], switches: Switch[], by: string | null): Promise<Board> {
    const board: Board = { notices, switches, updated_at: new Date().toISOString(), by };
    await this.ctx.storage.put('board', board);
    return board;
  }
}
