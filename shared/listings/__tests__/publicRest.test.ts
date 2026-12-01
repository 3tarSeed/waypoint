import { PublicListingsRest } from '../publicRest';

const row = {
  id: 'u1', name: 'Sample Bakery', phone: '(301) 555-0177', street: '45 Sample Rd', city: 'Potomac', state: 'MD', zip: '20854',
  kind: 'storefront', category: 'Food', product: 'Baked goods', savings: '10% off baked goods', min_age: 60, when: 'Every day',
  how_to_claim: 'Ask at the counter.', served_zips: [],
};

describe('reading live listings straight from Supabase', () => {
  it('asks the public view with the public key and maps rows', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => [row] });
    const src = new PublicListingsRest('https://abc.supabase.co', 'pub-key', fetchMock as never);
    const got = await src.liveListings();
    expect(fetchMock).toHaveBeenCalledWith('https://abc.supabase.co/rest/v1/public_listings?select=*', {
      headers: { apikey: 'pub-key', authorization: 'Bearer pub-key' },
    });
    expect(got).toEqual([expect.objectContaining({ id: 'u1', minAge: 60, howToClaim: 'Ask at the counter.', servedZips: [] })]);
  });

  it('a failed request is an error, so the app keeps what it had', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: false, status: 503, text: async () => 'down' });
    await expect(new PublicListingsRest('https://abc.supabase.co', 'k', fetchMock as never).liveListings()).rejects.toThrow('503');
  });
});
