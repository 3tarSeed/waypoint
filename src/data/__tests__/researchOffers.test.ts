import { mapResearchOffers, type ResearchRow } from '../researchOffers';
import { allRows } from '../../domain/today';
import { eligibility, whoFor } from '../../domain/eligibility';
import { NATIONWIDE_CATALOG } from '../nationwide';

const row = (over: Partial<ResearchRow>): ResearchRow => ({
  offer_id: 'x--age-offer', merchant: 'Example', merchant_type: 'merchant', category: 'Dining', offer_type: 'senior_rate_or_discount',
  eligibility_rule: 'age', min_age: 60, membership_or_rewards: null, participation: 'participating', scope: 'US', state_codes: null,
  city: null, benefit: '10% off eligible orders', schedule: null, restrictions: 'Participating restaurants only.', program_group: null,
  verification_status: 'merchant_verified', location_confirmation: 'call_to_confirm', source_url: 'https://example.com/deal',
  secondary_source_url: null, source_checked_on: '2026-12-05', ...over,
});

describe('Research offers become app deals', () => {
  it('an age deal keeps its age, source and check date', () => {
    const { offers, brands } = mapResearchOffers([row({})]);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ minAge: 60, memberships: [], sourceUrl: 'https://example.com/deal', sourceCheckedAt: '2026-12-05', nationwide: true, category: 'local' });
    expect(brands[0].name).toBe('Example');
    expect(offers[0].claimSteps.length).toBeGreaterThan(0);
  });

  it('an AARP-only deal has no age limit and needs AARP', () => {
    const [o] = mapResearchOffers([row({ eligibility_rule: 'membership', min_age: null, membership_or_rewards: 'AARP', offer_type: 'member_rate' })]).offers;
    expect(o.minAge).toBe(0);
    expect(o.memberships).toEqual(['AARP']);
    expect(whoFor(o)).toBe('AARP members');
  });

  it('AMAC is a membership too', () => {
    const [o] = mapResearchOffers([row({ eligibility_rule: 'membership', min_age: null, membership_or_rewards: 'AMAC' })]).offers;
    expect(o.memberships).toEqual(['AMAC']);
  });

  it('an unknown age says to ask, never "Everyone"', () => {
    const [o] = mapResearchOffers([row({ min_age: null })]).offers;
    expect(whoFor(o)).toBe('Age varies: ask');
    expect(eligibility(o, '65+', []).kind).toBe('check');
  });

  it('partner-only listings and regional chains with no states stay out', () => {
    const { offers, skipped } = mapResearchOffers([
      row({ offer_id: 'a', verification_status: 'partner_listed' }),
      row({ offer_id: 'b', scope: 'regional', state_codes: null, merchant: 'Brookshire’s' }),
    ]);
    expect(offers).toHaveLength(0);
    expect(skipped.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('deals already checked by hand are not shown twice', () => {
    const { offers } = mapResearchOffers([row({ offer_id: 'kohl-s--age-offer', merchant: "Kohl's" }), row({ offer_id: 'walgreens--age-offer', merchant: 'Walgreens' })]);
    expect(offers).toHaveLength(0);
  });

  it('a museum shows its city and only to people in its state', () => {
    const { offers, brands } = mapResearchOffers([row({ offer_id: 'zoo--md', merchant: 'Maryland Zoo', merchant_type: 'cultural_venue', category: 'Attractions', offer_type: 'senior_admission', scope: 'local', state_codes: 'MD', city: 'Baltimore', participation: 'single_venue', benefit: 'Reduced senior admission', min_age: 65 })]);
    expect(offers[0]).toMatchObject({ category: 'fun', states: ['MD'], placeLabel: 'Baltimore, MD' });
    expect(brands[0].name).toBe('Maryland Zoo');
    expect(offers[0].savings).not.toMatch(/senior/i);
  });

  it('hotel brands under one AARP agreement become one deal that every brand name finds', () => {
    const g = (id: string, merchant: string) => row({ offer_id: id, merchant, category: 'Lodging', eligibility_rule: 'membership', min_age: null, membership_or_rewards: 'AARP', program_group: 'aarp-wyndham-hotels-resorts', benefit: '10% off qualifying standard rates' });
    const { offers, brands } = mapResearchOffers([g('super-8--aarp', 'Super 8'), g('days-inn--aarp', 'Days Inn'), g('ramada--aarp', 'Ramada')]);
    expect(offers).toHaveLength(1);
    expect(offers[0].category).toBe('travel');
    expect(brands[0].name).toBe('Wyndham hotel brands');
    expect(brands[0].keywords).toEqual(expect.arrayContaining(['Super 8', 'Days Inn', 'Ramada', 'hotel']));
    expect(offers[0].limits).toMatch(/Super 8/);
  });

  it('reads days of the week from the schedule', () => {
    const m = (schedule: string) => mapResearchOffers([row({ schedule })]).offers[0].schedule.days;
    expect(m('Wednesdays')).toEqual([3]);
    expect(m('Tuesdays and Thursdays')).toEqual([2, 4]);
    expect(m('Fridays; some theatres also on Wednesdays')).toEqual([5]);
    expect(m('Daily')).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('sorts companies into the app’s categories', () => {
    const cat = (category: string) => mapResearchOffers([row({ category })]).offers[0].category;
    expect(cat('Car rental')).toBe('travel');
    expect(cat('Cinema')).toBe('fun');
    expect(cat('Wireless')).toBe('services');
    expect(cat('Grocery')).toBe('local');
  });

  it('a state-only offer is hidden outside that state', () => {
    const { offers, brands } = mapResearchOffers([row({ offer_id: 'verizon--age-offer', merchant: 'Verizon', category: 'Wireless', scope: 'state', state_codes: 'FL', min_age: 55 })]);
    const catalog = { ...NATIONWIDE_CATALOG, brands: [...NATIONWIDE_CATALOG.brands, ...brands], offers };
    const ctx = { catalog, bracket: '65+' as const, held: [], reports: [], now: '2026-12-08T12:00:00-05:00' };
    expect(allRows({ ...ctx, zip: '33101' }).some((r) => r.offer.id === 'verizon--age-offer')).toBe(true);
    expect(allRows({ ...ctx, zip: '20854' }).some((r) => r.offer.id === 'verizon--age-offer')).toBe(false);
  });

  it('no deal text uses the word "senior" except a company’s own program name', () => {
    const { offers } = mapResearchOffers([
      row({ offer_id: '1', benefit: 'Senior movie tickets', category: 'Cinema' }),
      row({ offer_id: '2', benefit: 'Reduced senior room rate', category: 'Lodging' }),
      row({ offer_id: '3', benefit: 'Reduced senior fare', category: 'Ferry' }),
      row({ offer_id: '4', benefit: 'Senior rate on select sailings', category: 'Cruise' }),
      row({ offer_id: '5', benefit: 'One free senior admission with purchase of at least one general admission ticket', category: 'Attractions' }),
      row({ offer_id: '6', benefit: '$22 senior general admission', category: 'Attractions' }),
    ]);
    for (const o of offers) expect(o.savings).not.toMatch(/senior/i);
  });
});
