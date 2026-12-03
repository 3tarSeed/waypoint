import { SupabaseReportsStore } from '../supabaseReports';

function fakeClient(opts: { session?: boolean; rows?: object[]; insertError?: object } = {}) {
  const calls: string[] = [];
  let session = opts.session ? { user: { id: 'u' } } : null;
  const q = (table: string) => {
    calls.push(`from:${table}`);
    const chain: Record<string, unknown> = {};
    chain.select = jest.fn(() => (table === 'public_reports' ? Promise.resolve({ data: opts.rows ?? [], error: null }) : chain));
    chain.insert = jest.fn((row: object) => { calls.push(`insert:${JSON.stringify(row)}`); return chain; });
    chain.single = jest.fn(() => Promise.resolve(opts.insertError ? { data: null, error: opts.insertError } : { data: { id: 'new-id' }, error: null }));
    chain.delete = jest.fn(() => chain);
    chain.eq = jest.fn((col: string, v: string) => { calls.push(`delete:${col}=${v}`); return Promise.resolve({ error: null }); });
    return chain;
  };
  const auth = {
    getSession: jest.fn(async () => ({ data: { session } })),
    signInAnonymously: jest.fn(async () => { calls.push('anon-sign-in'); session = { user: { id: 'u' } }; return { data: {}, error: null }; }),
  };
  return { client: { from: jest.fn(q), auth } as never, calls, auth };
}

describe('Shared reports over Supabase', () => {
  it('reads everyone\'s reports; the shopper\'s own come back as "me"', async () => {
    const { client } = fakeClient({ session: true, rows: [
      { id: '1', offer_id: 'o', store_id: 's', outcome: 'worked', reason: null, created_at: '2026-12-01T10:00:00Z', reporter: 'abc', mine: false },
      { id: '2', offer_id: 'o', store_id: 's', outcome: 'didnt', reason: 'no_discount', created_at: '2026-12-01T11:00:00Z', reporter: 'def', mine: true },
    ] });
    const rows = await new SupabaseReportsStore(client).load();
    expect(rows).toEqual([
      { id: '1', userId: 'abc', offerId: 'o', storeId: 's', outcome: 'worked', at: '2026-12-01T10:00:00Z', trusted: false },
      { id: '2', userId: 'me', offerId: 'o', storeId: 's', outcome: 'didnt', reason: 'no_discount', at: '2026-12-01T11:00:00Z', trusted: false },
    ]);
  });

  it('signs the phone in anonymously once, before the first report, then saves it', async () => {
    const { client, calls, auth } = fakeClient();
    const store = new SupabaseReportsStore(client);
    const id = await store.add({ offerId: 'o', storeId: 's', outcome: 'worked' });
    await store.add({ offerId: 'o2', storeId: 's', outcome: 'didnt', reason: 'store_closed' });
    expect(id).toBe('new-id');
    expect(auth.signInAnonymously).toHaveBeenCalledTimes(1);
    expect(calls).toContain('insert:{"offer_id":"o","store_id":"s","outcome":"worked","reason":null}');
    expect(calls.indexOf('anon-sign-in')).toBeLessThan(calls.findIndex((c) => c.startsWith('insert:')));
  });

  it('undo deletes the report by id', async () => {
    const { client, calls } = fakeClient({ session: true });
    await new SupabaseReportsStore(client).remove('r9');
    expect(calls).toContain('delete:id=r9');
  });

  it('a refused report (e.g. the daily limit) is an error', async () => {
    const { client } = fakeClient({ session: true, insertError: { message: 'Report daily limit reached' } });
    await expect(new SupabaseReportsStore(client).add({ offerId: 'o', storeId: 's', outcome: 'worked' })).rejects.toThrow('daily limit');
  });
});
