import type { Catalog } from '../domain/catalog';
import type { Brand, Offer, Report, Store } from '../domain/types';

/** Fixed "now" for the prototype: Tuesday, Dec 1, 2026, noon Eastern. */
export const NOW = '2026-12-01T12:00:00-05:00';

const daysAgo = (d: number) => new Date(new Date(NOW).getTime() - d * 864e5).toISOString();
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

// All businesses are fictional sample data.
export const brands: Brand[] = [
  { id: 'b-diner', name: 'Sample Diner' },
  { id: 'b-hillside', name: 'Hillside Market' },
  { id: 'b-cinema', name: 'Main Street Cinema' },
  { id: 'b-pharmacy', name: 'Village Pharmacy' },
  { id: 'b-fuel', name: 'Ridge Fuel' },
  { id: 'b-pancake', name: 'Prairie Pancake House' },
  { id: 'b-rail', name: 'Coastline Rail' },
  { id: 'b-catalog', name: 'Evergreen Catalog' },
];

export const stores: Store[] = [
  { id: 's-diner-rockville', brandId: 'b-diner', address: '100 Sample Ave', city: 'Rockville', state: 'MD', zip: '20850', lat: 39.084, lng: -77.153, phone: '+13015550101' },
  { id: 's-hillside-potomac', brandId: 'b-hillside', address: '200 Sample Rd', city: 'Potomac', state: 'MD', zip: '20854', lat: 39.04, lng: -77.205, phone: '+13015550102' },
  { id: 's-cinema-bethesda', brandId: 'b-cinema', address: '300 Sample St', city: 'Bethesda', state: 'MD', zip: '20814', lat: 38.984, lng: -77.094, phone: '+13015550103' },
  { id: 's-pharmacy-potomac', brandId: 'b-pharmacy', address: '400 Sample Ln', city: 'Potomac', state: 'MD', zip: '20854', lat: 39.03, lng: -77.2, phone: '+13015550104' },
  { id: 's-pharmacy-rockville', brandId: 'b-pharmacy', address: '410 Sample Ln', city: 'Rockville', state: 'MD', zip: '20852', lat: 39.06, lng: -77.12, phone: '+13015550105' },
  { id: 's-fuel-rockville', brandId: 'b-fuel', address: '500 Sample Pike', city: 'Rockville', state: 'MD', zip: '20852', lat: 39.07, lng: -77.13, phone: '+13015550106' },
  { id: 's-pancake-columbus', brandId: 'b-pancake', address: '600 Sample Hwy', city: 'Columbus', state: 'MT', zip: '59019', lat: 45.58, lng: -109.33, phone: '+14065550107' },
];

export const offers: Offer[] = [
  {
    id: 'o-diner-lunch', brandId: 'b-diner', savings: '10% off lunch', minAge: 60, memberships: [],
    when: 'Tuesdays, 11 am–2 pm', schedule: { days: [2], startMin: 660, endMin: 840 },
    limits: "Dine-in only. Can't be combined with other offers.",
    howToClaim: 'Ask for the discount when you order.',
    claimSteps: ['Go on a Tuesday between 11 am and 2 pm.', 'Ask for the discount when you order.', 'Have an ID ready in case they ask.'],
    participation: 'all', nationwide: false, category: 'local',
    sourceUrl: 'https://example.com/sample-diner', sourceCheckedAt: '2026-11-28',
    askScript: 'Do you offer 10% off lunch on Tuesdays for diners 60 and older?',
  },
  {
    id: 'o-hillside-tuesday', brandId: 'b-hillside', savings: '15% off groceries', minAge: 62, memberships: [],
    when: 'Tuesdays, all day', schedule: { days: [2] },
    limits: 'Excludes alcohol, gift cards and pharmacy.',
    howToClaim: 'Show your ID at the register.',
    claimSteps: ['Shop on a Tuesday.', 'Before you pay, ask if this store gives the 62+ discount.', 'Show your ID at the register.'],
    participation: 'unknown', nationwide: false, category: 'local',
    sourceUrl: 'https://example.com/hillside-market', sourceCheckedAt: '2026-11-30',
    askScript: 'Does this location offer 15% off groceries on Tuesdays for shoppers 62 and older?',
  },
  {
    id: 'o-cinema-matinee', brandId: 'b-cinema', savings: '$3 off movie tickets', minAge: 60, memberships: [],
    when: 'Every day, shows before 6 pm', schedule: { days: EVERY_DAY, endMin: 1080 },
    limits: 'Not valid for special events.',
    howToClaim: 'Ask for the 60+ ticket at the box office.',
    claimSteps: ['Pick a show that starts before 6 pm.', 'Ask for the 60+ ticket at the box office.'],
    participation: 'all', nationwide: false, category: 'local',
    sourceUrl: 'https://example.com/main-street-cinema', sourceCheckedAt: '2026-11-25',
    askScript: 'Do you offer $3 off tickets for shows before 6 pm for moviegoers 60 and older?',
  },
  {
    id: 'o-pharmacy-aarp', brandId: 'b-pharmacy', savings: '20% off store-brand items', minAge: 50, memberships: ['AARP'],
    when: 'Every day', schedule: { days: EVERY_DAY },
    limits: 'Store-brand items only. Excludes prescriptions.',
    howToClaim: 'Show your AARP card at the register.',
    claimSteps: ['Bring your AARP card.', 'Show your AARP card at the register.'],
    participation: 'named', namedStoreIds: ['s-pharmacy-potomac'], nationwide: false, category: 'local',
    sourceUrl: 'https://example.com/village-pharmacy', sourceCheckedAt: '2026-11-29',
    askScript: 'Do you offer 20% off store-brand items for AARP members?',
  },
  {
    id: 'o-fuel-cents', brandId: 'b-fuel', savings: '10¢ off per gallon', minAge: 60, memberships: [],
    when: 'Every day', schedule: { days: EVERY_DAY },
    limits: 'Up to 20 gallons per visit.',
    howToClaim: 'Show the cashier your ID before you pump.',
    claimSteps: ['Go inside before you pump.', 'Show the cashier your ID before you pump.'],
    participation: 'all', nationwide: false, category: 'gas',
    sourceUrl: 'https://example.com/ridge-fuel', sourceCheckedAt: '2026-11-27',
    askScript: 'Do you offer 10 cents off per gallon for drivers 60 and older?',
  },
  {
    id: 'o-pancake-breakfast', brandId: 'b-pancake', savings: '10% off breakfast', minAge: 55, memberships: [],
    when: 'Every day, 6 am–2 pm', schedule: { days: EVERY_DAY, startMin: 360, endMin: 840 },
    limits: 'Not valid on holidays.',
    howToClaim: 'Ask for the 55+ discount when you pay.',
    claimSteps: ['Order as usual.', 'Before you pay, ask for the 55+ discount.'],
    participation: 'unknown', nationwide: false, category: 'local',
    sourceUrl: 'https://example.com/prairie-pancake', sourceCheckedAt: '2026-11-30',
    askScript: 'Does this location offer 10% off breakfast for guests 55 and older?',
  },
  {
    id: 'o-rail-fares', brandId: 'b-rail', savings: '10% off train fares', minAge: 65, memberships: [],
    when: 'Most routes', schedule: { days: EVERY_DAY },
    limits: 'Most routes. Some peak trains excluded.',
    howToClaim: 'Choose the 65+ fare when you book.',
    claimSteps: ['Open the booking page.', 'Choose the 65+ fare when you book.', 'Bring ID on the train.'],
    participation: 'all', nationwide: true, category: 'travel',
    sourceUrl: 'https://example.com/coastline-rail', sourceCheckedAt: '2026-11-26',
    askScript: '',
  },
  {
    id: 'o-catalog-online', brandId: 'b-catalog', savings: '10% off online orders', minAge: 60, memberships: [],
    when: 'Every day, online', schedule: { days: EVERY_DAY },
    limits: 'Online orders only.',
    howToClaim: 'Enter your birth year at checkout.',
    claimSteps: ['Shop online.', 'Enter your birth year at checkout.'],
    participation: 'all', nationwide: true, category: 'local',
    sourceUrl: 'https://example.com/evergreen-catalog', sourceCheckedAt: '2026-11-26',
    askScript: '',
  },
];

export const seedReports: Report[] = [
  { userId: 'u3', offerId: 'o-diner-lunch', storeId: 's-diner-rockville', outcome: 'worked', at: daysAgo(1), trusted: false },
  { userId: 'u4', offerId: 'o-diner-lunch', storeId: 's-diner-rockville', outcome: 'worked', at: daysAgo(6), trusted: false },
  { userId: 'u5', offerId: 'o-diner-lunch', storeId: 's-diner-rockville', outcome: 'worked', at: daysAgo(12), trusted: true },
  { userId: 'u3', offerId: 'o-cinema-matinee', storeId: 's-cinema-bethesda', outcome: 'worked', at: daysAgo(40), trusted: false },
  { userId: 'u1', offerId: 'o-cinema-matinee', storeId: 's-cinema-bethesda', outcome: 'didnt', reason: 'no_discount', at: daysAgo(3), trusted: false },
  { userId: 'u2', offerId: 'o-cinema-matinee', storeId: 's-cinema-bethesda', outcome: 'didnt', reason: 'no_discount', at: daysAgo(9), trusted: false },
  { userId: 'u6', offerId: 'o-fuel-cents', storeId: 's-fuel-rockville', outcome: 'worked', at: daysAgo(4), trusted: false },
];

import { MONTGOMERY_ZIPS } from '../../shared/listings/zips';

export const zipCentroids: Record<string, { lat: number; lng: number }> = {
  ...MONTGOMERY_ZIPS,
  '20854': { lat: 39.032, lng: -77.211 },
  '59001': { lat: 45.523, lng: -109.443 },
};

export const brandById = (id: string) => brands.find((b) => b.id === id);
export const storeById = (id: string) => stores.find((s) => s.id === id);
export const offerById = (id: string) => offers.find((o) => o.id === id);

/** The fictional catalog, for tests and walkthroughs only. The real app starts with EMPTY_CATALOG. */
export const SAMPLE_CATALOG: Catalog = { brands, stores, offers, zipCentroids };
