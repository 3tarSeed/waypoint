import { parseZips } from '../zips';
import { validateListing } from '../validate';
import { runAutoChecks } from '../checks';
import { visibleToZip } from '../visibility';
import { MONTGOMERY_ZIPS } from '../zips';
import { toPublic, type BusinessListing, type ListingInput } from '../types';

export const handymanInput: ListingInput = {
  name: 'Sample Handyman Service', phone: '(301) 555-0188', street: '12 Sample Ct', city: 'Rockville', state: 'MD', zip: '20850',
  kind: 'service_area', category: 'Home repair', product: 'Small home repairs', savings: '15% off labor', minAge: 62,
  when: 'Weekdays', howToClaim: 'Mention Waypoint when you book.', servedZips: ['20850'], photos: [],
};
const live = (over: Partial<BusinessListing>): BusinessListing => ({
  ...handymanInput, id: 'b1', ownerId: 'o1', status: 'live', checks: [], updatedAt: '2026-12-01T12:00:00Z', ...over,
});

describe('parseZips', () => {
  it('cleans messy input and reports junk', () => {
    expect(parseZips('20854, 20850 ,20852\n20850 abc 1234')).toEqual({ zips: ['20854', '20850', '20852'], rejected: ['abc', '1234'] });
  });
});

describe('validateListing', () => {
  it('requires served ZIPs for comes-to-you businesses', () => {
    expect(validateListing({ ...handymanInput, servedZips: [] })).toContain('Add at least one ZIP code you serve.');
  });
  it('accepts a complete listing', () => {
    expect(validateListing(handymanInput)).toEqual([]);
  });
});

describe('runAutoChecks', () => {
  const byCheck = (input: ListingInput, c: string) => runAutoChecks(input).find((r) => r.check === c)!;
  it('blocks P.O. boxes', () => {
    expect(byCheck({ ...handymanInput, street: 'PO Box 12' }, 'address')).toEqual({ check: 'address', ok: false, message: 'Use a street address, not a P.O. box.' });
  });
  it('blocks scam wording', () => {
    expect(byCheck({ ...handymanInput, howToClaim: 'Pay with gift cards before we come' }, 'content').ok).toBe(false);
  });
  it('blocks a bad phone number', () => {
    expect(byCheck({ ...handymanInput, phone: '123' }, 'phone').ok).toBe(false);
  });
  it('limits served ZIPs to 50', () => {
    const many = Array.from({ length: 51 }, (_, i) => String(20800 + i));
    expect(byCheck({ ...handymanInput, servedZips: many }, 'zips').ok).toBe(false);
  });
  it('passes a clean listing', () => {
    expect(runAutoChecks(handymanInput).every((r) => r.ok)).toBe(true);
  });
});

describe('visibleToZip', () => {
  it('shows a comes-to-you business only in served ZIPs', () => {
    expect(visibleToZip(live({}), '20850', MONTGOMERY_ZIPS)).toEqual({ visible: true, servesArea: true, miles: null });
    expect(visibleToZip(live({}), '20852', MONTGOMERY_ZIPS).visible).toBe(false);
  });
  it('shows a storefront within 25 miles', () => {
    const bakery = live({ kind: 'storefront', zip: '20854', city: 'Potomac', servedZips: [] });
    const near = visibleToZip(bakery, '20850', MONTGOMERY_ZIPS);
    expect(near.visible).toBe(true);
    expect(near.servesArea).toBe(false);
    expect(near.miles).toBeGreaterThan(0);
    expect(visibleToZip(bakery, '21201', MONTGOMERY_ZIPS).visible).toBe(false);
  });
  it('never shows paused or blocked listings', () => {
    expect(visibleToZip(live({ status: 'paused' }), '20850', MONTGOMERY_ZIPS).visible).toBe(false);
    expect(visibleToZip(live({ status: 'blocked' }), '20850', MONTGOMERY_ZIPS).visible).toBe(false);
  });
});

describe('online businesses', () => {
  const online: ListingInput = { ...handymanInput, name: 'Sample Online Pharmacy', kind: 'online', servedZips: [] };
  it('need no served ZIP codes', () => {
    expect(validateListing(online)).toEqual([]);
    expect(runAutoChecks(online).every((c) => c.ok)).toBe(true);
  });
  it('are visible from any ZIP, including outside the area', () => {
    for (const zip of ['20850', '21201', '99999']) {
      expect(visibleToZip(live({ kind: 'online', servedZips: [] }), zip, MONTGOMERY_ZIPS)).toEqual({ visible: true, servesArea: false, miles: null });
    }
  });
  it('never show their street address to shoppers', () => {
    expect(toPublic(live({ kind: 'online', servedZips: [] })).street).toBeNull();
  });
});
