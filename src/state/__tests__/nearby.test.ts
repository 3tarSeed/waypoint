import { cityName, rowToStore, SupabaseNearby } from '../nearby';

describe('Nearby stores from Supabase', () => {
  it('shows chain store cities the same way, whatever case they arrive in', () => {
    expect(cityName('BETHESDA')).toBe('Bethesda');
    expect(cityName('SILVER SPRING')).toBe('Silver Spring');
    expect(cityName("COEUR D'ALENE")).toBe("Coeur D'Alene");
    expect(cityName('Rockville')).toBe('Rockville');
    expect(cityName('McLean')).toBe('McLean');
    expect(cityName('MCLEAN')).toBe('McLean');
    expect(cityName('MCKINNEY')).toBe('McKinney');
  });

  it('turns a store row into an app store, with a callable phone number or none', () => {
    const row = { id: 'ross:9', brand_id: 'ross', street: ' 12270 Rockville Pike ', city: 'ROCKVILLE', state: 'md', zip: '20852', lat: 39.05, lng: -77.12, phone: '(301) 555-0100' };
    expect(rowToStore(row)).toEqual({ id: 'ross:9', brandId: 'ross', address: '12270 Rockville Pike', city: 'Rockville', state: 'MD', zip: '20852', lat: 39.05, lng: -77.12, phone: '+13015550100' });
    expect(rowToStore({ ...row, phone: '+1 301-555-0100' }).phone).toBe('+13015550100');
    expect(rowToStore({ ...row, phone: 'call us' }).phone).toBe('');
    expect(rowToStore({ ...row, phone: null, city: null, street: null }).phone).toBe('');
  });

  const ROW = { id: 'kohls:1', brand_id: 'kohls', street: '1 A St', city: 'X', state: 'MD', zip: '20850', lat: 39, lng: -77, phone: null };
  function fakeClient(centre: { lat: number; lng: number } | null, opts: { rows?: unknown[]; fail?: boolean; nearestZip?: string | null } = {}) {
    const calls: unknown[] = [];
    return {
      calls,
      from: (t: string) => ({ select: () => ({ eq: (_c: string, v: string) => ({ maybeSingle: async () => { calls.push([t, v]); return { data: centre, error: opts.fail ? new Error('down') : null }; } }) }) }),
      rpc: async (fn: string, args: Record<string, unknown>) => {
        calls.push([fn, args]);
        return { data: (fn === 'nearest_zip' ? opts.nearestZip ?? null : opts.rows ?? []) as never, error: null };
      },
    };
  }

  it('from a ZIP: looks up its centre, then the stores within the distance for the chains asked for', async () => {
    const c = fakeClient({ lat: 39, lng: -77 }, { rows: [ROW] });
    const area = await new SupabaseNearby(c).load({ kind: 'zip', zip: '20854' }, 10, ['kohls']);
    expect(c.calls).toEqual([['zip_centroids', '20854'], ['stores_near_point', { p_lat: 39, p_lng: -77, p_miles: 10, p_brands: ['kohls'] }]]);
    expect(area).toMatchObject({ centre: { lat: 39, lng: -77 }, zip: '20854' });
    expect(area.stores.map((s) => s.id)).toEqual(['kohls:1']);
  });

  it('from the phone: names the nearest ZIP and measures from the phone, sending only the given point', async () => {
    const c = fakeClient(null, { rows: [ROW], nearestZip: '20854' });
    const area = await new SupabaseNearby(c).load({ kind: 'here', lat: 39.03, lng: -77.21 }, 25, ['kohls']);
    expect(c.calls).toEqual([
      ['nearest_zip', { p_lat: 39.03, p_lng: -77.21 }],
      ['stores_near_point', { p_lat: 39.03, p_lng: -77.21, p_miles: 25, p_brands: ['kohls'] }],
    ]);
    expect(area).toMatchObject({ centre: { lat: 39.03, lng: -77.21 }, zip: '20854' });
  });

  it('far from any US ZIP code, the phone finds nothing', async () => {
    const c = fakeClient(null, { nearestZip: null });
    expect(await new SupabaseNearby(c).load({ kind: 'here', lat: 51.5, lng: -0.12 }, 10, ['kohls'])).toEqual({ centre: null, zip: null, stores: [] });
  });

  it('a ZIP that does not exist has no centre and no stores, without asking for stores', async () => {
    const c = fakeClient(null);
    expect(await new SupabaseNearby(c).load({ kind: 'zip', zip: '00000' }, 10, ['kohls'])).toEqual({ centre: null, zip: null, stores: [] });
    expect(c.calls).toHaveLength(1);
  });

  it('lists the chains that have store lists, in either shape the server sends', async () => {
    expect(await new SupabaseNearby(fakeClient(null, { rows: ['kohls', 'ross'] })).chainsWithStores()).toEqual(['kohls', 'ross']);
    expect(await new SupabaseNearby(fakeClient(null, { rows: [{ chains_with_stores: 'amc' }] })).chainsWithStores()).toEqual(['amc']);
  });

  it('a failed lookup is an error, not "no such ZIP"', async () => {
    await expect(new SupabaseNearby(fakeClient(null, { fail: true })).load({ kind: 'zip', zip: '20854' }, 10, ['kohls'])).rejects.toThrow('down');
  });
});
