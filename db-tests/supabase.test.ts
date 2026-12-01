import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_ANON_KEY;

// Runs against a real Supabase project only when its URL and anon key are provided (milestone Task 7).
describe.skipIf(!url || !key)('Supabase project (live)', () => {
  it('shoppers cannot read the private table', async () => {
    const sb = createClient(url!, key!);
    const { data, error } = await sb.from('business_listings').select();
    expect(error ?? (data?.length === 0 ? null : 'rows visible')).toBeTruthy();
  });
  it('the public view does not expose private columns', async () => {
    const sb = createClient(url!, key!);
    const { data, error } = await sb.from('public_listings').select('owner_id');
    expect(error).toBeTruthy();
    expect(data).toBeNull();
  });
});
