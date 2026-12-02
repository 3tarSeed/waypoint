import type { PGlite } from '@electric-sql/pglite';
import { as, freshDb, OWNER_A, OWNER_B } from './harness';

const ADD = `insert into deal_reports (offer_id, store_id, outcome, reason) values ($1, $2, $3, $4) returning id`;
type Pub = { offer_id: string; store_id: string; outcome: string; reason: string | null; reporter: string; mine: boolean };

describe('Shared shopper reports (real Postgres via PGlite)', () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await freshDb();
    await db.exec(`insert into auth.users values ('${OWNER_A}'), ('${OWNER_B}')`);
  });
  const add = (who: string | null, outcome: 'worked' | 'didnt', reason: string | null = null, offer = 'o1') =>
    as(db, who, async () => (await db.query<{ id: string }>(ADD, [offer, 's1', outcome, reason])).rows[0].id);
  const seen = (who: string | null) => as(db, who, async () => (await db.query<Pub>('select * from public_reports')).rows);

  it('a shopper (anonymous sign-in) reports, and everyone sees it; only the author sees it as theirs', async () => {
    await add(OWNER_A, 'worked');
    const forA = await seen(OWNER_A);
    const forB = await seen(OWNER_B);
    const forAnon = await seen(null);
    expect(forA).toHaveLength(1);
    expect(forA[0].mine).toBe(true);
    expect(forB[0].mine).toBe(false);
    expect(forAnon[0].mine).toBe(false);
    expect(forB[0].reporter).toBe(forA[0].reporter);
    expect(forB[0].reporter).not.toContain(OWNER_A); // the account id itself is never shown
  });

  it('nobody can report without a phone sign-in, or as someone else', async () => {
    await expect(add(null, 'worked')).rejects.toThrow();
    await expect(as(db, OWNER_A, () => db.query(
      `insert into deal_reports (user_id, offer_id, store_id, outcome) values ($1, 'o1', 's1', 'worked')`, [OWNER_B]))).rejects.toThrow();
  });

  it('"It didn\'t work" needs one of the listed reasons; "It worked" has none', async () => {
    await expect(add(OWNER_A, 'didnt')).rejects.toThrow();
    await expect(add(OWNER_A, 'didnt', 'didnt_like_it')).rejects.toThrow();
    await expect(add(OWNER_A, 'worked', 'no_discount')).rejects.toThrow();
    await add(OWNER_A, 'didnt', 'no_discount');
  });

  it('a shopper can undo their own report but not anyone else\'s, and cannot edit reports', async () => {
    const mine = await add(OWNER_A, 'worked');
    await as(db, OWNER_B, () => db.query('delete from deal_reports where id = $1', [mine]));
    expect(await seen(null)).toHaveLength(1);
    await expect(as(db, OWNER_A, () => db.query(`update deal_reports set outcome = 'didnt' where id = $1`, [mine]))).rejects.toThrow();
    await as(db, OWNER_A, () => db.query('delete from deal_reports where id = $1', [mine]));
    expect(await seen(null)).toHaveLength(0);
  });

  it('the raw report table is not readable; only the public view is', async () => {
    await add(OWNER_A, 'worked');
    await expect(as(db, OWNER_B, () => db.query('select user_id from deal_reports'))).rejects.toThrow();
  });

  it('a daily limit stops one phone flooding reports', async () => {
    for (let i = 0; i < 30; i++) await add(OWNER_A, 'worked', null, `o${i}`);
    await expect(add(OWNER_A, 'worked', null, 'o-extra')).rejects.toThrow(/daily limit/);
    await add(OWNER_B, 'worked'); // others are unaffected
  });
});
