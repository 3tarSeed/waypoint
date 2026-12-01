import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, OWNER_A, OWNER_B } from './harness';

const INSERT = `insert into business_listings
  (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips)
  values ('Sample Handyman Service', '(301) 555-0188', '12 Sample Ct', 'Rockville', 'MD', '20850', 'service_area',
          'Home repair', 'Small home repairs', '15% off labor', 62, 'Weekdays', 'Mention Waypoint when you book.', '{20850,20877}')
  returning id`;

async function createAndPublish(db: PGlite): Promise<string> {
  return as(db, OWNER_A, async () => {
    const id = (await db.query<{ id: string }>(INSERT)).rows[0].id;
    await db.query('select publish_listing($1)', [id]);
    return id;
  });
}
const publicIds = async (db: PGlite) =>
  as(db, null, async () => (await db.query<{ id: string }>('select id from public_listings')).rows.map((r) => r.id));

describe('Supabase rules (real Postgres via PGlite)', () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await freshDb();
    await db.exec(`insert into auth.users values ('${OWNER_A}'), ('${OWNER_B}')`);
  });

  it('an owner cannot set their own publish status', async () => {
    const draftId = await as(db, OWNER_A, async () => (await db.query<{ id: string }>(INSERT)).rows[0].id);
    await expect(as(db, OWNER_A, () => db.query(`update business_listings set status = 'live' where id = $1`, [draftId]))).rejects.toThrow(/permission denied/);
    await expect(
      as(db, OWNER_A, () => db.query(`insert into business_listings (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, status)
        values ('X','(301) 555-0100','1 A St','Rockville','MD','20850','storefront','Food','Bread','10% off',60,'Daily','Ask','live')`)),
    ).rejects.toThrow(/permission denied/);
    expect(await publicIds(db)).not.toContain(draftId);
  });

  it('an owner cannot un-block a listing that failed a check', async () => {
    const id = await as(db, OWNER_A, async () => {
      const i = (await db.query<{ id: string }>(INSERT.replace("'12 Sample Ct'", "'PO Box 9'"))).rows[0].id;
      const r = await db.query<{ status: string }>('select (publish_listing($1)).status', [i]);
      expect(r.rows[0].status).toBe('blocked');
      return i;
    });
    await expect(as(db, OWNER_A, () => db.query(`update business_listings set status = 'live' where id = $1`, [id]))).rejects.toThrow(/permission denied/);
    expect(await publicIds(db)).not.toContain(id);
  });

  it('another business cannot publish, pause, or edit my listing', async () => {
    const id = await createAndPublish(db);
    await expect(as(db, OWNER_B, () => db.query('select pause_listing($1)', [id]))).rejects.toThrow(/not your listing/);
    await as(db, OWNER_B, () => db.query(`update business_listings set savings = '99% off' where id = $1`, [id]));
    const savings = await as(db, null, async () => (await db.query<{ savings: string }>('select savings from public_listings where id = $1', [id])).rows[0].savings);
    expect(savings).toBe('15% off labor');
  });

  it('shoppers cannot read private fields', async () => {
    const id = await createAndPublish(db);
    await expect(as(db, null, () => db.query('select * from business_listings'))).rejects.toThrow(/permission denied/);
    const row = await as(db, null, async () => (await db.query<Record<string, unknown>>('select * from public_listings where id = $1', [id])).rows[0]);
    expect(row).toBeDefined();
    expect(Object.keys(row)).not.toContain('owner_id');
    expect(Object.keys(row)).not.toContain('checks');
    expect(Object.keys(row)).not.toContain('status');
    expect(row.street).toBeNull();
  });

  it('a paused deal is gone on the next read, and back after resume', async () => {
    const id = await createAndPublish(db);
    expect(await publicIds(db)).toContain(id);
    await as(db, OWNER_A, () => db.query('select pause_listing($1)', [id]));
    expect(await publicIds(db)).not.toContain(id);
    await as(db, OWNER_A, () => db.query('select resume_listing($1)', [id]));
    expect(await publicIds(db)).toContain(id);
  });

  it('an edit that fails a check takes a live deal down', async () => {
    const id = await createAndPublish(db);
    await as(db, OWNER_A, () => db.query(`update business_listings set street = 'P.O. Box 4' where id = $1`, [id]));
    expect(await publicIds(db)).not.toContain(id);
  });
});
