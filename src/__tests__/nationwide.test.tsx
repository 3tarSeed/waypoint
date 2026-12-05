import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { NATIONWIDE_CATALOG } from '../data/nationwide';
import { brandIn } from '../domain/catalog';
import { DealDetailScreen } from '../screens/DealDetailScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { AppStateProvider } from '../state/AppState';
import { ListingsSourceProvider } from '../state/ListingsSource';
import type { Area, NearbySource, Place } from '../state/nearby';
import { MemoryProfileStore, MemoryReportsStore, type Profile } from '../state/stores';
import type { Store } from '../domain/types';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

const TUESDAY = '2026-12-08T12:00:00-05:00';
const WEDNESDAY = '2026-12-09T12:00:00-05:00';
const ME: Profile = { zip: '20854', bracket: '65+', held: [] };

// Stores as the server returns them near Potomac (20854): no Denny's within 10 miles there.
const store = (id: string, brandId: string, address: string, city: string, lat: number, lng: number, phone = ''): Store =>
  ({ id, brandId, address, city, state: 'MD', zip: '', lat, lng, phone });
const NEAR_20854: Area = {
  centre: { lat: 39.032, lng: -77.211 }, zip: '20854',
  stores: [
    store('amc:1', 'amc', '7101 Democracy Blvd', 'Bethesda', 39.025, -77.147),
    store('ross:1', 'ross', '12270 Rockville Pike', 'Rockville', 39.058, -77.121, '+13015550100'),
    store('kohls:1', 'kohls', '9871 Washingtonian Blvd', 'Gaithersburg', 39.117, -77.198),
  ],
};
const NEAR_21201: Area = { centre: { lat: 39.295, lng: -76.622 }, zip: '21201', stores: [store('dennys:1', 'dennys', '1 Sample St', 'Baltimore', 39.3, -76.62)] };

class FakeNearby implements NearbySource {
  calls: { zip: string; miles: number; brandIds: string[] }[] = [];
  fail = false;
  async load(place: Place, miles: number, brandIds: string[]): Promise<Area> {
    const zip = place.kind === 'zip' ? place.zip : 'here';
    this.calls.push({ zip, miles, brandIds });
    if (this.fail) throw new Error('offline');
    return zip === '20854' ? NEAR_20854 : zip === '21201' ? NEAR_21201 : { centre: null, zip: null, stores: [] };
  }
}

const show = (ui: React.ReactElement, now: string, profile = ME, nearby: NearbySource = new FakeNearby()) =>
  render(
    <AppStateProvider catalog={NATIONWIDE_CATALOG} profileStore={new MemoryProfileStore(profile)} reportsStore={new MemoryReportsStore()} nearby={nearby} now={now}>
      <ListingsSourceProvider repo={new MemoryListingRepo()}>{ui}</ListingsSourceProvider>
    </AppStateProvider>,
  );

describe('Real nationwide deals', () => {
  it('every deal names a real company, links its official page, and says when it was checked', () => {
    for (const o of NATIONWIDE_CATALOG.offers) {
      expect(brandIn(NATIONWIDE_CATALOG, o.brandId)).toBeTruthy();
      expect(o.sourceUrl).toMatch(/^https:\/\/(www\.)?(kohls|rossstores|michaels|dennys|amctheatres|amtrak|nps|choicehotels|aarp|acg\.aaa)\.(com|gov|org)\//);
      expect(o.sourceCheckedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // Every deal is for older customers, or (no age limit) for members of a club Waypoint asks about.
      if (o.minAge > 0) expect(o.minAge).toBeGreaterThanOrEqual(50); else expect(o.memberships.length).toBeGreaterThan(0);
      expect(o.schedule.days.length).toBeGreaterThan(0);
      expect(o.claimSteps.length).toBeGreaterThan(0);
      expect(o.savings + o.howToClaim).not.toMatch(/sample|example\.com/i);
    }
  });

  it('in-store deals belong to real stores; travel and Michaels stay nationwide', () => {
    const inStore = NATIONWIDE_CATALOG.offers.filter((o) => !o.nationwide).map((o) => o.id);
    expect(inStore).toEqual(['kohls-wednesday', 'ross-tuesday', 'dennys-55-menu', 'amc-senior-ticket']);
  });

  it('asks for stores within 10 miles of the shopper, for the in-store chains only', async () => {
    const nearby = new FakeNearby();
    await show(<TodayScreen />, TUESDAY, ME, nearby);
    await screen.findByText(/Rockville · /);
    expect(nearby.calls[0]).toEqual({ zip: '20854', miles: 10, brandIds: ['kohls', 'ross', 'dennys', 'amc'] });
  });

  it('day-specific deals show only on their day, at the nearby store', async () => {
    await show(<TodayScreen />, TUESDAY);
    expect(await screen.findByText(/Ross Dress for Less/)).toBeTruthy();
    expect(screen.getByText(/Rockville · \d+\.\d mi/)).toBeTruthy();
    expect(screen.queryByText(/Kohl's/)).toBeNull();
  });

  it("on Wednesday it's Kohl's turn", async () => {
    await show(<TodayScreen />, WEDNESDAY);
    expect(await screen.findByText(/Kohl's/)).toBeTruthy();
    expect(screen.getByText(/Gaithersburg · /)).toBeTruthy();
    expect(screen.queryByText(/Ross Dress for Less/)).toBeNull();
  });

  it("a chain with no store within 10 miles doesn't show", async () => {
    await show(<TodayScreen />, TUESDAY);
    await screen.findByText(/Ross Dress for Less/);
    expect(screen.queryByText(/Denny's/)).toBeNull();
  });

  it('a ZIP code that does not exist says so', async () => {
    await show(<TodayScreen />, TUESDAY, { ...ME, zip: '00000' });
    expect(await screen.findByText("We couldn't find ZIP code 00000.")).toBeTruthy();
  });

  it('when stores cannot load, it says so and can try again', async () => {
    const nearby = new FakeNearby();
    nearby.fail = true;
    await show(<TodayScreen />, TUESDAY, ME, nearby);
    expect(await screen.findByText("We couldn't load stores near you.")).toBeTruthy();
    nearby.fail = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Ross Dress for Less/)).toBeTruthy();
    expect(screen.queryByText("We couldn't load stores near you.")).toBeNull();
  });

  it('a shopper too young for a deal does not see it', async () => {
    await show(<TodayScreen />, WEDNESDAY, { ...ME, bracket: '55-59' });
    expect((await screen.findAllByText(/Michaels · Nationwide/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Kohl's/)).toBeNull();
  });

  it('travel deals are under Travel', async () => {
    await show(<TodayScreen />, TUESDAY);
    await fireEvent.press(await screen.findByRole('button', { name: 'Travel' }));
    expect(screen.getByText(/Amtrak/)).toBeTruthy();
    expect(screen.getByText(/National Parks/)).toBeTruthy();
  });

  it('a restaurant whose owners set their own menus says to ask at that restaurant before you pay', async () => {
    await show(<DealDetailScreen offerId="dennys-55-menu" storeId="dennys:1" />, TUESDAY, { ...ME, zip: '21201' });
    expect(await screen.findByText('Not confirmed at this store yet. Ask before you pay.')).toBeTruthy();
    expect(screen.getByText('“Do you have the 55+ menu here?”')).toBeTruthy();
    expect(screen.getByText(/1 Sample St, Baltimore, MD/)).toBeTruthy();
  });

  it('a store with a phone number offers a call', async () => {
    await show(<DealDetailScreen offerId="ross-tuesday" storeId="ross:1" />, TUESDAY);
    expect(await screen.findByRole('button', { name: 'Call (301) 555-0100' })).toBeTruthy();
  });

  it('a store without a phone number offers directions only', async () => {
    await show(<DealDetailScreen offerId="amc-senior-ticket" storeId="amc:1" />, TUESDAY);
    expect(await screen.findByRole('button', { name: 'Directions' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Call/ })).toBeNull();
  });

  it("Michaels links the company's page from anywhere", async () => {
    await show(<DealDetailScreen offerId="michaels-everyday" storeId="online" />, TUESDAY);
    expect(await screen.findByRole('button', { name: 'See the company’s page' })).toBeTruthy();
  });

  it('a travel deal offers booking', async () => {
    await show(<DealDetailScreen offerId="amtrak-65" storeId="online" />, TUESDAY);
    expect(await screen.findByRole('button', { name: 'View booking options' })).toBeTruthy();
  });
});

describe('Gas: real fuel savings for AARP and AAA members', () => {
  it('Gas shows the Shell offers, marked as needing the membership when you have none', async () => {
    await show(<TodayScreen />, TUESDAY, { ...ME, dealView: 'cards' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Gas' }));
    expect(await screen.findByTestId('card-shell-aarp-online')).toBeTruthy();
    expect(screen.getByTestId('card-shell-aaa-online')).toBeTruthy();
    expect(screen.getAllByText(/^Check eligibility: needs AARP · /).length).toBeGreaterThan(0);
  });

  it('an AARP member qualifies for the AARP offer', async () => {
    await show(<TodayScreen />, TUESDAY, { ...ME, held: ['AARP'], dealView: 'cards' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Gas' }));
    const card = await screen.findByTestId('card-shell-aarp-online');
    expect(within(card).getByText(/^Ages 50\+ · AARP members · /)).toBeTruthy();
  });

  it('the AAA offer has no age limit, so it never says "Ages 0+"', async () => {
    await show(<TodayScreen />, TUESDAY, { ...ME, held: ['AAA'], dealView: 'cards' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Gas' }));
    const card = await screen.findByTestId('card-shell-aaa-online');
    expect(within(card).getByText(/^AAA members · /)).toBeTruthy();
    expect(screen.queryByText(/Ages 0\+/)).toBeNull();
  });

  it('the deal page explains how to link the membership at the pump', async () => {
    await show(<DealDetailScreen offerId="shell-aarp" storeId="online" />, TUESDAY, { ...ME, held: ['AARP'] });
    expect(await screen.findByText(/Link your Fuel Rewards account to your AARP membership/)).toBeTruthy();
    expect(screen.queryByText(/Ages 0\+/)).toBeNull();
  });
});
