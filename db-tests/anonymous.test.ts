import type { PGlite } from '@electric-sql/pglite';
import { as, asPhone, freshDb, OWNER_A } from './harness';

const PHONE = '33333333-3333-3333-3333-333333333333';
const INSERT = `insert into business_listings
  (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips)
  values ('Sample Bakery', '(301) 555-0177', '45 Sample Rd', 'Potomac', 'MD', '20854', 'storefront',
          'Bakery', 'Bread', '10% off', 60, 'Every day', 'Ask at the register', '{}') returning id`;

describe('Phones signed in anonymously (shoppers) are not businesses', () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await freshDb();
    await db.exec(`insert into auth.users values ('${OWNER_A}'), ('${PHONE}')`);
  });

  it('cannot create a listing', async () => {
    await expect(asPhone(db, PHONE, () => db.query(INSERT))).rejects.toThrow(/row-level security/);
  });

  it('cannot upload listing photos', async () => {
    await expect(asPhone(db, PHONE, () => db.query(
      `insert into storage.objects (bucket_id, name) values ('listing-photos', $1)`, [`${PHONE}/x.jpg`]))).rejects.toThrow(/row-level security/);
  });

  it('can still report whether a deal worked', async () => {
    await asPhone(db, PHONE, () => db.query(`insert into deal_reports (offer_id, store_id, outcome) values ('o', 's', 'worked')`));
  });

  it('a business signed in by email still can create a listing', async () => {
    await as(db, OWNER_A, () => db.query(INSERT));
  });
});
