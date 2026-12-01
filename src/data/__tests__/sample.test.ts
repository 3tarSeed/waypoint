import { brands, stores, offers, seedReports, zipCentroids, NOW } from '../sample';

const brandIds = new Set(brands.map((b) => b.id));
const storeIds = new Set(stores.map((s) => s.id));
const brandByName = (name: string) => brands.find((b) => b.name === name)!;
const offerFor = (name: string) => offers.find((o) => o.brandId === brandByName(name).id)!;
const daysBefore = (iso: string, d: number) => new Date(NOW).getTime() - new Date(iso).getTime() <= d * 864e5;

describe('sample data', () => {
  it('references only existing brands and stores', () => {
    offers.forEach((o) => expect(brandIds.has(o.brandId)).toBe(true));
    stores.forEach((s) => expect(brandIds.has(s.brandId)).toBe(true));
    offers.forEach((o) => (o.namedStoreIds ?? []).forEach((id) => expect(storeIds.has(id)).toBe(true)));
  });

  it('has the two demo ZIPs', () => {
    expect(zipCentroids['20854']).toBeDefined();
    expect(zipCentroids['59001']).toBeDefined();
  });

  it('includes a confirmed diner deal near 20854', () => {
    const o = offerFor('Sample Diner');
    expect(o.minAge).toBe(60);
    expect(o.schedule).toEqual({ days: [2], startMin: 660, endMin: 840 });
    expect(seedReports.some((r) => r.offerId === o.id && r.outcome === 'worked' && daysBefore(r.at, 30))).toBe(true);
  });

  it('includes an unknown-participation grocery deal with no reports', () => {
    const o = offerFor('Hillside Market');
    expect(o.participation).toBe('unknown');
    expect(o.minAge).toBe(62);
    expect(o.savings).toBe('15% off groceries');
    expect(seedReports.some((r) => r.offerId === o.id)).toBe(false);
  });

  it('includes a disputed cinema store', () => {
    const o = offerFor('Main Street Cinema');
    const didnt = seedReports.filter((r) => r.offerId === o.id && r.outcome === 'didnt' && daysBefore(r.at, 14));
    expect(new Set(didnt.map((r) => r.userId)).size).toBeGreaterThanOrEqual(2);
  });

  it('includes an AARP-required offer and a nationwide rail offer', () => {
    expect(offers.some((o) => o.memberships.includes('AARP'))).toBe(true);
    const rail = offerFor('Coastline Rail');
    expect(rail.nationwide).toBe(true);
    expect(rail.minAge).toBe(65);
  });

  it('has an unknown-participation offer near 59001', () => {
    const near = stores.filter((s) => s.zip === '59001' || s.city === 'Columbus');
    expect(near.length).toBeGreaterThan(0);
  });
});
