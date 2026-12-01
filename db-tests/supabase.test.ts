import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { blocked } from './liveChecks';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_ANON_KEY;

// Runs against a real Supabase project only when its URL and anon key are provided (milestone Task 7).
describe.skipIf(!url || !key)('Supabase project (live)', () => {
  const sb = () => createClient(url!, key!);

  it('reaches the project (otherwise every other result here means nothing)', async () => {
    const { error } = await sb().from('public_listings').select('id');
    expect(error).toBeNull();
  });

  it('shoppers cannot read the private table', async () => {
    expect(blocked(await sb().from('business_listings').select())).toBe(true);
  });
  it('the public view does not expose private columns', async () => {
    const { data, error } = await sb().from('public_listings').select('owner_id');
    expect((error as { code?: string } | null)?.code).toBeTruthy();
    expect(data).toBeNull();
  });
  it('shoppers cannot change or delete anything through the public view', async () => {
    expect(blocked(await sb().from('public_listings').update({ savings: '99% off' }).neq('id', '00000000-0000-0000-0000-000000000000').select())).toBe(true);
    expect(blocked(await sb().from('public_listings').delete().neq('id', '00000000-0000-0000-0000-000000000000').select())).toBe(true);
  });
  it('shoppers cannot change ZIP locations', async () => {
    expect(blocked(await sb().from('zip_centroids').update({ lat: 0 }).eq('zip', '20850').select())).toBe(true);
  });
});
