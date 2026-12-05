import { eligibility } from '../eligibility';
import { latestReports, storeStatus } from '../evidence';
import { isUsableToday, offerAppliesAtStore } from '../schedule';
import { todaySections } from '../today';
import { searchDeals } from '../search';
import { offerById, storeById, seedReports, NOW, SAMPLE_CATALOG } from '../../data/sample';
import type { Report } from '../types';

const diner = offerById('o-diner-lunch')!;
const hillside = offerById('o-hillside-tuesday')!;
const rail = offerById('o-rail-fares')!;
const pharmacy = offerById('o-pharmacy-aarp')!;
const CINEMA = { offerId: 'o-cinema-matinee', storeId: 's-cinema-bethesda' };
const WED = '2026-12-02T12:00:00-05:00';
const plusDays = (d: number) => new Date(new Date(NOW).getTime() + d * 864e5).toISOString();
const worked = (userId: string, at: string, trusted = false): Report => ({ userId, ...CINEMA, outcome: 'worked', at, trusted });
const ctx = (zip: string, extra: object = {}) => ({ catalog: SAMPLE_CATALOG, zip, bracket: '65+' as const, held: [], category: 'local' as const, reports: seedReports, now: NOW, ...extra });

describe('eligibility', () => {
  it('qualifies when bracket clears min age', () => {
    expect(eligibility(diner, '65+', [])).toEqual({ kind: 'qualifies', label: 'You qualify' });
  });
  it('asks to check when bracket crosses the cutoff', () => {
    expect(eligibility(hillside, '60-64', [])).toEqual({ kind: 'check', label: 'Check eligibility: 62+' });
  });
  it('excludes when bracket is entirely below', () => {
    expect(eligibility(rail, '50-54', []).kind).toBe('excluded');
  });
  it('asks to check when a required membership is missing', () => {
    expect(eligibility(pharmacy, '65+', [])).toEqual({ kind: 'check', label: 'Check eligibility: needs AARP' });
    expect(eligibility(pharmacy, '65+', ['AARP']).kind).toBe('qualifies');
  });
});

describe('evidence', () => {
  it('keeps one report per user per store, latest wins', () => {
    const rs: Report[] = [
      { userId: 'me', ...CINEMA, outcome: 'didnt', reason: 'other', at: plusDays(-2), trusted: false },
      { userId: 'me', ...CINEMA, outcome: 'worked', at: plusDays(-1), trusted: false },
    ];
    const l = latestReports(rs);
    expect(l).toHaveLength(1);
    expect(l[0].outcome).toBe('worked');
  });
  it('marks the cinema disputed', () => {
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, seedReports, NOW)).toBe('disputed');
  });
  it('one didnt report alone does not dispute', () => {
    const one = seedReports.filter((r) => r.userId !== 'u2');
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, one, NOW)).not.toBe('disputed');
  });
  it('a repeat didnt from the same user counts once', () => {
    const rs = seedReports.filter((r) => r.userId !== 'u2').concat({ userId: 'u1', ...CINEMA, outcome: 'didnt', reason: 'other', at: plusDays(-1), trusted: false });
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, rs, NOW)).not.toBe('disputed');
  });
  it('restores with two newer worked reports from other users', () => {
    const rs = [...seedReports, worked('u7', plusDays(-1)), worked('u8', plusDays(-0.5))];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, rs, NOW)).toBe('reported_working');
  });
  it('restores with one newer worked report from a trusted user', () => {
    const rs = [...seedReports, worked('u7', plusDays(-1), true)];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, rs, NOW)).toBe('reported_working');
  });
  it('one untrusted worked report does not restore', () => {
    const rs = [...seedReports, worked('u7', plusDays(-1))];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, rs, NOW)).toBe('disputed');
  });
  it('stays disputed when the reports age out with no new evidence', () => {
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, seedReports, plusDays(30))).toBe('disputed');
  });
  it('a recent worked report gives reported_working; none gives call_to_confirm', () => {
    expect(storeStatus('o-diner-lunch', 's-diner-rockville', seedReports, NOW)).toBe('reported_working');
    expect(storeStatus('o-hillside-tuesday', 's-hillside-potomac', seedReports, NOW)).toBe('call_to_confirm');
  });
});

describe('schedule and participation', () => {
  it('diner is usable Tuesday noon but not Wednesday noon', () => {
    expect(isUsableToday(diner, NOW, 'MD')).toBe(true);
    expect(isUsableToday(diner, WED, 'MD')).toBe(false);
  });
  it('named offer does not apply at an unlisted store', () => {
    expect(offerAppliesAtStore(pharmacy, storeById('s-pharmacy-rockville')!)).toBe(false);
    expect(offerAppliesAtStore(pharmacy, storeById('s-pharmacy-potomac')!)).toBe(true);
  });
});

describe('todaySections', () => {
  const ids = (rows: { offer: { id: string } }[]) => rows.map((r) => r.offer.id);

  it('splits 20854 into reported working, call to confirm and nationwide', () => {
    const t = todaySections(ctx('20854'));
    expect(ids(t.reportedWorking)).toContain('o-diner-lunch');
    expect(ids(t.callToConfirm)).toContain('o-hillside-tuesday');
    // Nearby lists only nationwide shops; train fares are under Travel.
    expect(ids(t.nationwide)).toEqual(['o-catalog-online']);
    expect(t.hasConfirmedNearby).toBe(true);
    const all = [...t.reportedWorking, ...t.callToConfirm, ...t.nationwide];
    expect(all.some((r) => r.offer.id === 'o-cinema-matinee')).toBe(false);
    expect(all.some((r) => r.store?.id === 's-pharmacy-rockville')).toBe(false);
  });
  it('keeps the disputed cinema out of Today after 30 days with no new reports', () => {
    const t = todaySections(ctx('20854', { now: plusDays(30) }));
    expect([...t.reportedWorking, ...t.callToConfirm].some((r) => r.offer.id === 'o-cinema-matinee')).toBe(false);
  });
  it('hides the diner on Wednesday', () => {
    const t = todaySections(ctx('20854', { now: WED }));
    expect(ids([...t.reportedWorking, ...t.callToConfirm])).not.toContain('o-diner-lunch');
  });
  it('shows the empty state for 59001', () => {
    const t = todaySections(ctx('59001'));
    expect(t.hasConfirmedNearby).toBe(false);
    expect(t.reportedWorking).toHaveLength(0);
    expect(ids(t.callToConfirm)).toContain('o-pancake-breakfast');
    expect(t.nationwide.length).toBeGreaterThan(0);
  });
  it('does not throw for an unknown ZIP', () => {
    const t = todaySections(ctx('99999'));
    expect(t.reportedWorking).toHaveLength(0);
    expect(t.callToConfirm).toHaveLength(0);
    expect(t.nationwide.length).toBeGreaterThan(0);
  });
  it('filters by category', () => {
    const t = todaySections(ctx('20854', { category: 'gas' }));
    expect(ids(t.reportedWorking)).toEqual(['o-fuel-cents']);
    expect(t.nationwide).toHaveLength(0);
    const tr = todaySections(ctx('20854', { category: 'travel' }));
    expect(ids(tr.nationwide)).toEqual(['o-rail-fares']);
  });
});

describe('searchDeals', () => {
  it('finds the disputed cinema', () => {
    const rows = searchDeals('cinema', ctx('20854'));
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe('disputed');
  });
  it('returns nothing for an empty query', () => {
    expect(searchDeals('  ', ctx('20854'))).toEqual([]);
  });
});

describe('Monthly discount days (Fred Meyer: first Tuesday; Fry\'s: first Wednesday)', () => {
  const firstTue = { ...offerById('o-diner-lunch')!, schedule: { days: [2], firstOfMonth: true } };
  it('is usable on the first Tuesday of the month only', () => {
    expect(isUsableToday(firstTue, '2026-12-01T12:00:00-08:00', 'OR')).toBe(true); // Tue Dec 1
    expect(isUsableToday(firstTue, '2026-12-08T12:00:00-08:00', 'OR')).toBe(false); // second Tuesday
    expect(isUsableToday(firstTue, '2027-01-05T12:00:00-08:00', 'WA')).toBe(true); // Tue Jan 5
  });
  it('uses the store\'s own time zone (Arizona, Pacific), not the East Coast', () => {
    // 10:30 pm Tuesday Dec 1 in Phoenix is already Wednesday Dec 2 in New York.
    const firstWed = { ...firstTue, schedule: { days: [3], firstOfMonth: true } };
    expect(isUsableToday(firstWed, '2026-12-02T05:30:00Z', 'AZ')).toBe(false);
    expect(isUsableToday(firstWed, '2026-12-02T19:00:00Z', 'AZ')).toBe(true);
  });
});
