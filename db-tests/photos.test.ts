import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, OWNER_A, OWNER_B } from './harness';

const INSERT = `insert into business_listings
  (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips)
  values ('Sample Bakery', '(301) 555-0177', '45 Sample Rd', 'Potomac', 'MD', '20854', 'storefront',
          'Bakery', 'Bread', '10% off', 60, 'Every day', 'Ask at the register', '{}')
  returning id`;
const mine = (owner: string, n: number) => `${owner}/photo-${n}.jpg`;

describe('Listing photos (real Postgres via PGlite)', () => {
  let db: PGlite;
  let id: string;
  beforeEach(async () => {
    db = await freshDb();
    await db.exec(`insert into auth.users values ('${OWNER_A}'), ('${OWNER_B}')`);
    id = await as(db, OWNER_A, async () => {
      const i = (await db.query<{ id: string }>(INSERT)).rows[0].id;
      await db.query('select publish_listing($1)', [i]);
      return i;
    });
  });
  const setPhotos = (who: string, photos: string[]) =>
    as(db, who, () => db.query('update business_listings set photos = $1 where id = $2', [photos, id]));
  const publicPhotos = async () =>
    as(db, null, async () => (await db.query<{ photos: string[] }>('select photos from public_listings where id = $1', [id])).rows[0].photos);

  it('an owner adds up to 3 of their own photos, and shoppers see them at once', async () => {
    await setPhotos(OWNER_A, [mine(OWNER_A, 1), mine(OWNER_A, 2), mine(OWNER_A, 3)]);
    expect(await publicPhotos()).toEqual([mine(OWNER_A, 1), mine(OWNER_A, 2), mine(OWNER_A, 3)]);
  });

  it('a fourth photo is refused', async () => {
    await expect(setPhotos(OWNER_A, [1, 2, 3, 4].map((n) => mine(OWNER_A, n)))).rejects.toThrow(/photos/);
  });

  it("a listing cannot show another business's photo or a path outside its folder", async () => {
    await expect(setPhotos(OWNER_A, [mine(OWNER_B, 1)])).rejects.toThrow(/photos/);
    await expect(setPhotos(OWNER_A, [`${OWNER_A}/../${OWNER_B}/x.jpg`])).rejects.toThrow(/photos/);
    await expect(setPhotos(OWNER_A, ['https://evil.example/x.jpg'])).rejects.toThrow(/photos/);
  });

  it('a new listing starts with no photos', async () => {
    expect(await publicPhotos()).toEqual([]);
  });

  it('the photo bucket is public, small-file and images only', async () => {
    const b = (await db.query<{ public: boolean; file_size_limit: number; allowed_mime_types: string[] }>(
      `select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'listing-photos'`)).rows[0];
    expect(b.public).toBe(true);
    expect(Number(b.file_size_limit)).toBeLessThanOrEqual(3 * 1024 * 1024);
    expect(b.allowed_mime_types).toEqual(['image/jpeg', 'image/png', 'image/webp']);
  });

  it('a business uploads and deletes only in its own folder; shoppers cannot upload', async () => {
    const put = (who: string | null, name: string) =>
      as(db, who, () => db.query(`insert into storage.objects (bucket_id, name) values ('listing-photos', $1)`, [name]));
    await put(OWNER_A, mine(OWNER_A, 1));
    await expect(put(OWNER_A, mine(OWNER_B, 1))).rejects.toThrow(/row-level security/);
    await expect(put(null, `anon/x.jpg`)).rejects.toThrow(/row-level security/);
    await as(db, OWNER_B, () => db.query(`delete from storage.objects where name = $1`, [mine(OWNER_A, 1)]));
    expect((await db.query('select 1 from storage.objects where name = $1', [mine(OWNER_A, 1)])).rows).toHaveLength(1);
    await as(db, OWNER_A, () => db.query(`delete from storage.objects where name = $1`, [mine(OWNER_A, 1)]));
    expect((await db.query('select 1 from storage.objects where name = $1', [mine(OWNER_A, 1)])).rows).toHaveLength(0);
  });
});
