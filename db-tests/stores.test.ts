import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, OWNER_A } from './harness';

type Near = { id: string; brand_id: string; miles: number };

describe('Nationwide stores (real Postgres via PGlite)', () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await freshDb();
    await db.exec(`
      insert into zip_centroids values ('10001', 40.7506, -73.9972), ('99501', 61.2163, -149.8762) on conflict do nothing;
      insert into chain_stores (id, brand_id, name, street, city, state, zip, lat, lng) values
        ('ross:1', 'ross', 'Ross', '1 A St', 'Rockville', 'MD', '20852', 39.05, -77.12),
        ('ross:2', 'ross', 'Ross', '2 B St', 'Gaithersburg', 'MD', '20878', 39.13, -77.23),
        ('ross:far', 'ross', 'Ross', '9 Far Rd', 'Frederick', 'MD', '21701', 39.42, -77.41),
        ('kohls:1', 'kohls', 'Kohl''s', '3 C St', 'Rockville', 'MD', '20850', 39.09, -77.17),
        ('ross:nyc', 'ross', 'Ross', '4 D St', 'New York', 'NY', '10001', 40.75, -73.99);
    `);
  });
  const near = (zip: string, miles: number, brands: string[]) =>
    as(db, null, async () => (await db.query<Near>('select id, brand_id, miles from stores_near($1, $2, $3)', [zip, miles, brands])).rows);

  it('finds the chosen chains within the distance, nearest first, anywhere in the country', async () => {
    const md = await near('20854', 10, ['ross', 'kohls']);
    expect(md.map((r) => r.id)).toEqual(['kohls:1', 'ross:1', 'ross:2']);
    expect(md.every((r, i) => i === 0 || r.miles >= md[i - 1].miles)).toBe(true);
    expect((await near('10001', 10, ['ross'])).map((r) => r.id)).toEqual(['ross:nyc']);
    expect(await near('99501', 10, ['ross'])).toEqual([]);
  });

  it('only the chains asked for', async () => {
    expect((await near('20854', 10, ['kohls'])).map((r) => r.id)).toEqual(['kohls:1']);
  });

  it('a wider distance reaches further, but never past 50 miles', async () => {
    expect((await near('20854', 30, ['ross'])).map((r) => r.id)).toContain('ross:far');
    expect((await near('20854', 5000, ['ross'])).map((r) => r.id)).not.toContain('ross:nyc');
  });

  it('an unknown ZIP finds nothing', async () => {
    expect(await near('00000', 10, ['ross'])).toEqual([]);
  });

  it('shoppers can read stores but nobody outside the loader can change them', async () => {
    await expect(as(db, OWNER_A, () => db.query(`insert into chain_stores (id, brand_id, lat, lng) values ('x', 'ross', 1, 1)`))).rejects.toThrow();
    await expect(as(db, null, () => db.query(`delete from chain_stores`))).rejects.toThrow();
  });

  it("the loader's key is hidden and checked only for the server", async () => {
    await expect(as(db, null, () => db.query('select * from private.loader_key'))).rejects.toThrow();
    await expect(as(db, OWNER_A, () => db.query(`select loader_key_ok('x')`))).rejects.toThrow();
    const key = (await db.query<{ key: string }>('select key from private.loader_key')).rows[0].key;
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    await db.exec('set role service_role');
    expect((await db.query<{ ok: boolean }>('select loader_key_ok($1) as ok', [key])).rows[0].ok).toBe(true);
    expect((await db.query<{ ok: boolean }>('select loader_key_ok($1) as ok', ['wrong'])).rows[0].ok).toBe(false);
    await db.exec('reset role');
  });

  it('only the database can call the loader, and it sends the key every month for each chain', async () => {
    await expect(as(db, null, () => db.query(`select private.call_loader('job=zips')`))).rejects.toThrow();
    await expect(as(db, OWNER_A, () => db.query(`select private.call_loader('job=zips')`))).rejects.toThrow();
    await db.query(`select private.call_loader('job=zips')`);
    const call = (await db.query<{ url: string; headers: Record<string, string> }>('select url, headers from net.calls')).rows[0];
    expect(call.url).toMatch(/\/functions\/v1\/waypoint-loader\?job=zips$/);
    expect(call.headers['x-loader-key']).toMatch(/^[0-9a-f]{64}$/);
    const jobs = (await db.query<{ jobname: string }>(`select jobname from cron.job where jobname like 'waypoint-stores-%' order by 1`)).rows.map((r) => r.jobname);
    expect(jobs).toEqual(['waypoint-stores-amc', 'waypoint-stores-dennys', 'waypoint-stores-kohls', 'waypoint-stores-michaels', 'waypoint-stores-ross']);
    // Every chain insists on a near-complete list before replacing what it has.
    const cmds = (await db.query<{ command: string }>(`select command from cron.job where jobname like 'waypoint-stores-%'`)).rows;
    expect(cmds.every((c) => /&min=\d{3,4}'/.test(c.command))).toBe(true);
  });

  it('live business listings carry their ZIP centre', async () => {
    await db.exec(`insert into auth.users values ('${OWNER_A}')`);
    const id = await as(db, OWNER_A, async () => {
      const i = (await db.query<{ id: string }>(`insert into business_listings
        (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips)
        values ('Sample Bakery', '(301) 555-0177', '45 Sample Rd', 'Potomac', 'MD', '20854', 'storefront',
          'Bakery', 'Bread', '10% off', 60, 'Every day', 'Ask at the register', '{}') returning id`)).rows[0].id;
      await db.query('select publish_listing($1)', [i]);
      return i;
    });
    const row = (await as(db, null, () => db.query<{ lat: number; lng: number }>('select lat, lng from public_listings where id = $1', [id]))).rows[0];
    expect(row.lat).toBeCloseTo(39.032, 2);
    expect(row.lng).toBeCloseTo(-77.211, 2);
  });
});
