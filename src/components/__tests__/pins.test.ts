import { pinsFor } from '../DealMap';
import type { DealRow } from '../../domain/today';

// Just enough of a row for placing pins.
const row = (storeId: string, name: string, lat: number, lng: number, miles: number, offerId = `${storeId}-deal`): DealRow => ({
  offer: { id: offerId } as DealRow['offer'], brand: { id: name, name }, miles,
  store: { id: storeId, brandId: name, address: '', city: 'Gaithersburg', state: 'MD', zip: '', lat, lng, phone: '' },
  status: 'call_to_confirm', eligibility: { kind: 'qualifies', label: '' }, usableToday: true,
});

describe('Map pins', () => {
  it('one pin per store, nearest first', () => {
    const pins = pinsFor([row('far', 'Ross', 39.2, -77.2, 12), row('near', "Kohl's", 39.05, -77.2, 2)]);
    expect(pins.map((p) => p.id)).toEqual(['near', 'far']);
  });

  it('stores at the same shopping center share one pin that lists them all', () => {
    const pins = pinsFor([
      row('kohls:1', "Kohl's", 39.117, -77.198, 6.0),
      row('amc:1', 'AMC Theatres', 39.119, -77.197, 6.1), // about 150 m away
      row('ross:1', 'Ross', 39.058, -77.121, 5.6),
    ]);
    expect(pins).toHaveLength(2);
    expect(pins[1].stores.map((s) => s.name)).toEqual(["Kohl's", 'AMC Theatres']);
  });

  it('two deals at one store stay one stop on one pin', () => {
    const pins = pinsFor([row('kohls:1', "Kohl's", 39.1, -77.2, 6, 'a'), row('kohls:1', "Kohl's", 39.1, -77.2, 6, 'b')]);
    expect(pins).toHaveLength(1);
    expect(pins[0].stores).toHaveLength(1);
    expect(pins[0].stores[0].rows.map((r) => r.offer.id)).toEqual(['a', 'b']);
  });

  it('businesses that come to you (no distance) get no pin', () => {
    expect(pinsFor([{ ...row('svc', 'Handyman', 39, -77, 0), miles: null }])).toEqual([]);
  });
});
