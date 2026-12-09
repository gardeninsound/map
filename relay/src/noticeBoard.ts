import { DurableObject } from 'cloudflare:workers';
import { EMPTY_BOARD, type Board, type Notice } from './board';

/**
 * The notice board's storage, one Durable Object per app (`idFromName(appId)`): the list of notices
 * Mike and Jim wrote on /admin/ (src/board.ts), who saved it last and when. Small: at most 30 notices.
 */
export class NoticeBoard extends DurableObject {
  async read(): Promise<Board> {
    return (await this.ctx.storage.get<Board>('board')) ?? EMPTY_BOARD;
  }

  /** replace the whole board (already checked by normalizeBoard) */
  async write(notices: Notice[], by: string | null): Promise<Board> {
    const board: Board = { notices, updated_at: new Date().toISOString(), by };
    await this.ctx.storage.put('board', board);
    return board;
  }
}
