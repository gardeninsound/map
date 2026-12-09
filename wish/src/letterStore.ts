import { DurableObject } from 'cloudflare:workers';
import type { Source, Subscriber } from './letter';

/**
 * The newsletter list (letter.ts): one object, private. No public address reads it; Mike and Jim see it,
 * download it as a CSV and forget addresses on /admin/ (behind Cloudflare Access). Nothing here logs an
 * address. Joining twice keeps the first record (when and how they first said yes).
 */
export class Letter extends DurableObject {
  private ready = false;

  private sql() {
    const sql = this.ctx.storage.sql;
    if (!this.ready) {
      sql.exec('CREATE TABLE IF NOT EXISTS list (email TEXT PRIMARY KEY, at TEXT NOT NULL, source TEXT NOT NULL, consent INTEGER NOT NULL)');
      this.ready = true;
    }
    return sql;
  }

  add(email: string, source: Source, consent: number): void {
    this.sql().exec('INSERT OR IGNORE INTO list (email, at, source, consent) VALUES (?, ?, ?, ?)', email, new Date().toISOString(), source, consent);
  }

  /** everyone, oldest first */
  list(): Subscriber[] {
    return [...this.sql().exec('SELECT email, at, source, consent FROM list ORDER BY at')].map((r) => ({
      email: r.email as string,
      at: r.at as string,
      source: r.source as Source,
      consent: r.consent as number,
    }));
  }

  forget(email: string): void {
    this.sql().exec('DELETE FROM list WHERE email = ?', email);
  }
}
