import type { PGlite } from '@electric-sql/pglite';
import { NotOwnerError, type ListingRepo } from '../shared/listings/repo';
import { inputToRow, rowToListing, rowToPublic, type ListingRow } from '../shared/listings/rowMapping';
import type { ListingInput } from '../shared/listings/types';
import { as } from './harness';

/** Test-only repo: the real migration in Postgres, driven exactly as Supabase clients would (as the signed-in user). */
export class PgliteListingRepo implements ListingRepo {
  private ids = new Map<string, string>();
  constructor(private db: PGlite) {}

  /** Map the contract's owner names ('owner-a') to auth.users ids. */
  private async uid(owner: string): Promise<string> {
    if (!this.ids.has(owner)) {
      const id = (await this.db.query<{ id: string }>('insert into auth.users values (gen_random_uuid()) returning id')).rows[0].id;
      this.ids.set(owner, id);
    }
    return this.ids.get(owner)!;
  }
  private async call(owner: string, fn: string, id: string) {
    try {
      return await as(this.db, await this.uid(owner), async () => rowToListing((await this.db.query<ListingRow>(`select (${fn}($1)).*`, [id])).rows[0]));
    } catch (e) {
      if (/not your listing/.test(String(e))) throw new NotOwnerError();
      throw e;
    }
  }

  async create(owner: string, input: ListingInput) {
    const r = inputToRow(input);
    const cols = Object.keys(r).map((k) => `"${k}"`).join(', ');
    const vals = Object.keys(r).map((_, i) => `$${i + 1}`).join(', ');
    return as(this.db, await this.uid(owner), async () =>
      rowToListing((await this.db.query<ListingRow>(`insert into business_listings (${cols}) values (${vals}) returning *`, Object.values(r))).rows[0]));
  }
  async update(owner: string, id: string, input: ListingInput) {
    const r = inputToRow(input);
    const sets = Object.keys(r).map((k, i) => `"${k}" = $${i + 2}`).join(', ');
    const rows = await as(this.db, await this.uid(owner), async () =>
      (await this.db.query<ListingRow>(`update business_listings set ${sets} where id = $1 returning *`, [id, ...Object.values(r)])).rows);
    if (!rows.length) throw new NotOwnerError();
    return rowToListing(rows[0]);
  }
  publish(owner: string, id: string) { return this.call(owner, 'publish_listing', id); }
  pause(owner: string, id: string) { return this.call(owner, 'pause_listing', id); }
  resume(owner: string, id: string) { return this.call(owner, 'resume_listing', id); }
  async listMine(owner: string) {
    return as(this.db, await this.uid(owner), async () =>
      (await this.db.query<ListingRow>('select * from business_listings order by updated_at')).rows.map(rowToListing));
  }
  async liveListings() {
    return as(this.db, null, async () => (await this.db.query<Parameters<typeof rowToPublic>[0]>('select * from public_listings')).rows.map(rowToPublic));
  }
}
