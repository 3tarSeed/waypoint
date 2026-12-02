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

  it('a ZIP code that does not exist blocks the listing with a plain message', async () => {
    await as(db, OWNER_A, async () => {
      const i = (await db.query<{ id: string }>(INSERT.replace("'20850'", "'00000'"))).rows[0].id;
      const r = await db.query<{ status: string; checks: { check: string; ok: boolean; message: string }[] }>('select (publish_listing($1)).status, (publish_listing($1)).checks', [i]);
      expect(r.rows[0].status).toBe('blocked');
      expect(r.rows[0].checks.find((c) => c.check === 'address')).toMatchObject({ ok: false, message: "We couldn't find that ZIP code. Check the number." });
    });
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

  it('shoppers cannot change or delete listings through the public view', async () => {
    const id = await createAndPublish(db);
    for (const who of [null, OWNER_B]) {
      await expect(as(db, who, () => db.query(`update public_listings set savings = '99% off' where id = $1`, [id]))).rejects.toThrow(/permission denied|cannot (update|delete from|insert into) view/);
      await expect(as(db, who, () => db.query('delete from public_listings where id = $1', [id]))).rejects.toThrow(/permission denied|cannot (update|delete from|insert into) view/);
      await expect(as(db, who, () => db.query(`insert into public_listings (name) values ('Fake')`))).rejects.toThrow(/permission denied|cannot (update|delete from|insert into) view/);
    }
    const savings = await as(db, null, async () => (await db.query<{ savings: string }>('select savings from public_listings where id = $1', [id])).rows[0].savings);
    expect(savings).toBe('15% off labor');
  });

  it('shoppers can read ZIP locations but not change them', async () => {
    const rows = await as(db, null, async () => (await db.query('select zip from zip_centroids')).rows);
    expect(rows.length).toBeGreaterThan(0);
    for (const who of [null, OWNER_A]) {
      await expect(as(db, who, () => db.query(`update zip_centroids set lat = 0 where zip = '20850'`))).rejects.toThrow(/permission denied/);
      await expect(as(db, who, () => db.query(`delete from zip_centroids`))).rejects.toThrow(/permission denied/);
      await expect(as(db, who, () => db.query(`insert into zip_centroids values ('99999', 0, 0)`))).rejects.toThrow(/permission denied/);
    }
  });

  it('shoppers cannot call the listing functions', async () => {
    const id = await createAndPublish(db);
    await expect(as(db, null, () => db.query('select pause_listing($1)', [id]))).rejects.toThrow(/permission denied/);
    await expect(as(db, null, () => db.query('select * from own_listing($1)', [id]))).rejects.toThrow(/permission denied/);
  });

  it('a listing can never become live without passing its checks, however the status is set', async () => {
    const id = await as(db, OWNER_A, async () => (await db.query<{ id: string }>(INSERT.replace("'12 Sample Ct'", "'PO Box 9'"))).rows[0].id);
    // Even a direct write that skips publish_listing (e.g. two requests racing) is re-checked at write time.
    await db.query(`update business_listings set status = 'live' where id = $1`, [id]);
    const s = (await db.query<{ status: string }>('select status from business_listings where id = $1', [id])).rows[0].status;
    expect(s).toBe('blocked');
    expect(await publicIds(db)).not.toContain(id);
  });

  it('fixing a blocked listing re-checks it and puts it live', async () => {
    const id = await as(db, OWNER_A, async () => {
      const i = (await db.query<{ id: string }>(INSERT.replace("'12 Sample Ct'", "'PO Box 9'"))).rows[0].id;
      await db.query('select publish_listing($1)', [i]);
      await db.query(`update business_listings set street = '12 Sample Ct' where id = $1`, [i]);
      return i;
    });
    expect(await publicIds(db)).toContain(id);
  });

  it('an online business goes live with no served ZIPs and its street stays private', async () => {
    const id = await as(db, OWNER_A, async () => {
      const i = (await db.query<{ id: string }>(`insert into business_listings
        (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim)
        values ('Sample Online Pharmacy', '(301) 555-0199', '9 Sample Way', 'Rockville', 'MD', '20852', 'online',
                'Health', 'Vitamins', '10% off orders', 60, 'Every day', 'Enter code WAYPOINT60 at checkout.') returning id`)).rows[0].id;
      const r = await db.query<{ status: string }>('select (publish_listing($1)).status', [i]);
      expect(r.rows[0].status).toBe('live');
      return i;
    });
    const row = await as(db, null, async () => (await db.query<{ street: string | null; kind: string }>('select street, kind from public_listings where id = $1', [id])).rows[0]);
    expect(row).toEqual({ street: null, kind: 'online' });
  });
});
