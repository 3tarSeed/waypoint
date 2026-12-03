import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, OWNER_A } from './harness';

type Near = { id: string; miles: number };

// 20854 (Potomac) centre in the test ZIP table; the point below is a rounded spot in Potomac.
const POTOMAC = { lat: 39.03, lng: -77.21 };

describe('Searching near a point (real Postgres via PGlite)', () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await freshDb();
    await db.exec(`
      insert into zip_centroids values ('10001', 40.7506, -73.9972) on conflict do nothing;
      insert into chain_stores (id, brand_id, name, street, city, state, zip, lat, lng) values
        ('ross:1', 'ross', 'Ross', '1 A St', 'Rockville', 'MD', '20852', 39.05, -77.12),
        ('ross:far', 'ross', 'Ross', '9 Far Rd', 'Germantown', 'MD', '20874', 39.25, -77.35),
        ('kohls:1', 'kohls', 'Kohl''s', '3 C St', 'Rockville', 'MD', '20850', 39.09, -77.17);
    `);
  });

  const storesAt = (lat: number, lng: number, miles: number, brands: string[]) =>
    as(db, null, async () => (await db.query<Near>('select id, miles from stores_near_point($1, $2, $3, $4)', [lat, lng, miles, brands])).rows);

  it('finds the same stores from a ZIP and from its centre', async () => {
    const c = (await db.query<{ lat: number; lng: number }>(`select lat, lng from zip_centroids where zip = '20854'`)).rows[0];
    const fromZip = await as(db, null, async () => (await db.query<Near>(`select id, miles from stores_near('20854', 10, array['ross','kohls'])`)).rows);
    expect(await storesAt(c.lat, c.lng, 10, ['ross', 'kohls'])).toEqual(fromZip);
  });

  it('5, 10 and 25 miles reach further each time, never past 50', async () => {
    // kohls:1 is about 4.7 miles away, ross:1 about 5.0, ross:far about 17.
    expect((await storesAt(POTOMAC.lat, POTOMAC.lng, 5, ['ross', 'kohls'])).map((r) => r.id)).toEqual(['kohls:1']);
    expect((await storesAt(POTOMAC.lat, POTOMAC.lng, 10, ['ross', 'kohls'])).map((r) => r.id)).toEqual(['kohls:1', 'ross:1']);
    expect((await storesAt(POTOMAC.lat, POTOMAC.lng, 25, ['ross'])).map((r) => r.id)).toEqual(['ross:1', 'ross:far']);
    const capped = await storesAt(POTOMAC.lat, POTOMAC.lng, 5000, ['ross']);
    expect(Math.max(...capped.map((r) => r.miles))).toBeLessThanOrEqual(50);
  });

  it('a point off the map finds nothing, and bad coordinates are refused', async () => {
    expect(await storesAt(0, 0, 10, ['ross'])).toEqual([]);
    await expect(storesAt(95, 0, 10, ['ross'])).rejects.toThrow(/coordinates/);
  });

  it('names the nearest ZIP code to a point, or none far from any', async () => {
    const z = (lat: number, lng: number) => as(db, null, async () => (await db.query<{ zip: string | null }>('select nearest_zip($1, $2) as zip', [lat, lng])).rows[0].zip);
    expect(await z(POTOMAC.lat, POTOMAC.lng)).toBe('20854');
    expect(await z(40.75, -74.0)).toBe('10001');
    expect(await z(0, 0)).toBeNull();
  });

  describe('business listings near a point', () => {
    beforeEach(async () => { await db.exec(`insert into auth.users values ('${OWNER_A}')`); });
    const add = async (name: string, zip: string, kind: string, served: string) => {
      const id = await as(db, OWNER_A, async () => {
        const i = (await db.query<{ id: string }>(`insert into business_listings
          (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips)
          values ($1, '(301) 555-0188', '12 Sample Ct', 'Town', 'MD', $2, $3, 'Food', 'Bread', '10% off', 60, 'Daily', 'Ask', $4)
          returning id`, [name, zip, kind, served])).rows[0].id;
        await db.query('select publish_listing($1)', [i]);
        return i;
      });
      return id;
    };
    const listingsAt = (lat: number, lng: number, miles: number) =>
      as(db, null, async () => (await db.query<{ name: string; miles: number | null }>('select name, miles from listings_near($1, $2, $3) order by name', [lat, lng, miles])).rows);

    it('storefronts within the distance, service businesses that serve the nearest ZIP, and online businesses', async () => {
      await add('Potomac Bakery', '20854', 'storefront', '{}');
      await add('Baltimore Diner', '21201', 'storefront', '{}');
      await add('Handyman Serving Potomac', '20850', 'service_area', '{20854,20850}');
      await add('Handyman Elsewhere', '20850', 'service_area', '{20877}');
      await add('Online Pharmacy', '20852', 'online', '{}');
      await add('Far Shop That Delivers Here', '21201', 'both', '{20854}');
      const near = await listingsAt(POTOMAC.lat, POTOMAC.lng, 10);
      expect(near.map((r) => r.name)).toEqual(['Far Shop That Delivers Here', 'Handyman Serving Potomac', 'Online Pharmacy', 'Potomac Bakery']);
      expect(near.find((r) => r.name === 'Potomac Bakery')!.miles).toBeLessThan(2);
      expect((await listingsAt(POTOMAC.lat, POTOMAC.lng, 50)).map((r) => r.name)).toContain('Baltimore Diner');
    });

    it('never shows a paused or draft listing', async () => {
      const id = await add('Paused Bakery', '20854', 'storefront', '{}');
      await as(db, OWNER_A, () => db.query('select pause_listing($1)', [id]));
      expect((await listingsAt(POTOMAC.lat, POTOMAC.lng, 10)).map((r) => r.name)).not.toContain('Paused Bakery');
    });
  });

  it('anyone can read near a point, but the functions change nothing', async () => {
    await expect(as(db, null, () => db.query(`select * from stores_near_point(39.03, -77.21, 10, array['ross'])`))).resolves.toBeTruthy();
    const vol = (await db.query<{ proname: string; provolatile: string }>(
      `select proname, provolatile from pg_proc where proname in ('stores_near_point','listings_near','nearest_zip') order by 1`)).rows;
    expect(vol).toEqual([
      { proname: 'listings_near', provolatile: 's' }, { proname: 'nearest_zip', provolatile: 's' }, { proname: 'stores_near_point', provolatile: 's' },
    ]);
  });
});

describe('Chains with a store list', () => {
  it('names each chain that has stores, once, for anyone', async () => {
    const db = await freshDb();
    await db.exec(`insert into chain_stores (id, brand_id, name, lat, lng) values ('a:1','ross','Ross',1,1),('a:2','ross','Ross',2,2),('b:1','kohls','Kohl''s',3,3)`);
    const rows = await as(db, null, async () => (await db.query<{ c: string }>('select chains_with_stores() as c')).rows.map((r) => r.c));
    expect(rows).toEqual(['kohls', 'ross']);
  });
});
