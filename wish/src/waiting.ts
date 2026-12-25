import { DurableObject } from 'cloudflare:workers';
import { KEEP_DAYS } from './notify';

export type Waiter = { issue: number; emails: string[]; since: string };

/**
 * Who asked to hear when their wish is built: wish (issue number) → email, and when. One object for
 * the whole idea box. Private: no public address reads it; Mike and Jim see it on /admin/ (behind
 * Cloudflare Access) and in the email when a wish is built. An address is deleted once its wish is
 * built (and they've been told) or closed, or after KEEP_DAYS.
 */
export class Waiting extends DurableObject {
  private ready = false;

  private sql() {
    const sql = this.ctx.storage.sql;
    if (!this.ready) {
      sql.exec('CREATE TABLE IF NOT EXISTS waiting (issue INTEGER NOT NULL, email TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (issue, email))');
      this.ready = true;
    }
    return sql;
  }

  add(issue: number, email: string): void {
    this.sql().exec('INSERT OR IGNORE INTO waiting (issue, email, at) VALUES (?, ?, ?)', issue, email, new Date().toISOString());
  }

  /** every wish someone's waiting on, oldest first (old ones let go first) */
  list(): Waiter[] {
    const sql = this.sql();
    sql.exec('DELETE FROM waiting WHERE at < ?', new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString());
    const by = new Map<number, Waiter>();
    for (const r of sql.exec('SELECT issue, email, at FROM waiting ORDER BY at')) {
      const issue = r.issue as number;
      let w = by.get(issue);
      if (!w) by.set(issue, (w = { issue, emails: [], since: r.at as string }));
      w.emails.push(r.email as string);
    }
    return [...by.values()];
  }

  /** which of Cloudflare's limits Mike and Jim have been emailed about on `day` (relay/src/limits.ts) */
  toldLimits(day: string): string[] {
    return [...this.limitsSql().exec('SELECT key FROM told_limits WHERE day = ?', day)].map((r) => r.key as string);
  }

  /** they've been told about these on `day`; earlier days are forgotten */
  tellLimits(day: string, keys: string[]): void {
    const sql = this.limitsSql();
    sql.exec('DELETE FROM told_limits WHERE day < ?', day);
    for (const key of keys) sql.exec('INSERT OR IGNORE INTO told_limits (day, key) VALUES (?, ?)', day, key);
  }

  private limitsSql() {
    const sql = this.ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS told_limits (day TEXT NOT NULL, key TEXT NOT NULL, PRIMARY KEY (day, key))');
    return sql;
  }

  /** a wish is done with (built and told, or closed): forget everyone who waited on it */
  drop(issue: number): void {
    this.sql().exec('DELETE FROM waiting WHERE issue = ?', issue);
  }

  /** forget one address, on one wish or (issue null) all of them */
  forget(email: string, issue: number | null): void {
    if (issue === null) this.sql().exec('DELETE FROM waiting WHERE email = ?', email);
    else this.sql().exec('DELETE FROM waiting WHERE issue = ? AND email = ?', issue, email);
  }
}
