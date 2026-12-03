import { storeReportedClosed } from '../evidence';
import { allRows } from '../today';
import { NOW, SAMPLE_CATALOG } from '../../data/sample';
import type { Report } from '../types';

const ago = (days: number) => new Date(new Date(NOW).getTime() - days * 864e5).toISOString();
const closed = (userId: string, days: number, storeId = 'S', offerId = 'O'): Report =>
  ({ userId, offerId, storeId, outcome: 'didnt', reason: 'store_closed', at: ago(days), trusted: false });
const worked = (userId: string, days: number, storeId = 'S', offerId = 'O'): Report =>
  ({ userId, offerId, storeId, outcome: 'worked', at: ago(days), trusted: false });

describe('A store reported closed', () => {
  it('is closed when two different people say so within 60 days', () => {
    expect(storeReportedClosed('S', [closed('a', 3), closed('b', 1)], NOW)).toBe(true);
  });

  it('one report, or one person twice, is not enough', () => {
    expect(storeReportedClosed('S', [closed('a', 3)], NOW)).toBe(false);
    expect(storeReportedClosed('S', [closed('a', 3), closed('a', 1)], NOW)).toBe(false);
  });

  it('counts reports about any deal at that store, but not other stores', () => {
    expect(storeReportedClosed('S', [closed('a', 3, 'S', 'O1'), closed('b', 1, 'S', 'O2')], NOW)).toBe(true);
    expect(storeReportedClosed('S', [closed('a', 3, 'S'), closed('b', 1, 'T')], NOW)).toBe(false);
  });

  it('old reports expire after 60 days', () => {
    expect(storeReportedClosed('S', [closed('a', 70), closed('b', 65)], NOW)).toBe(false);
  });

  it('a later "it worked" there means it is open again', () => {
    expect(storeReportedClosed('S', [closed('a', 5), closed('b', 4), worked('c', 2)], NOW)).toBe(false);
  });

  it('someone who changes their own report to "worked" no longer counts', () => {
    expect(storeReportedClosed('S', [closed('a', 5), closed('b', 4), worked('b', 3, 'S', 'O')], NOW)).toBe(false);
  });

  it('is hidden from the deals near the shopper', () => {
    const before = allRows({ catalog: SAMPLE_CATALOG, zip: '20854', bracket: '65+', held: [], reports: [], now: NOW });
    const store = before.find((r) => r.store && r.miles != null)!.store!;
    const reports = [closed('a', 2, store.id, 'any'), closed('b', 1, store.id, 'any')];
    const after = allRows({ catalog: SAMPLE_CATALOG, zip: '20854', bracket: '65+', held: [], reports, now: NOW });
    expect(after.some((r) => r.store?.id === store.id)).toBe(false);
    expect(after.length).toBeLessThan(before.length);
  });
});
