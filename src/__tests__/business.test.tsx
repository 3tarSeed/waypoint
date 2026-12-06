import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { SAMPLE_BAKERY, SAMPLE_HANDYMAN, SAMPLE_ONLINE } from '../../shared/listings/sampleBusinesses';
import { SampleAppStateProvider as AppStateProvider } from '../testing/SampleAppState';
import { ListingsSourceProvider, useListings } from '../state/ListingsSource';
import { TodayScreen } from '../screens/TodayScreen';
import { DealDetailScreen } from '../screens/DealDetailScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));

async function seeded() {
  const repo = new MemoryListingRepo();
  const bakery = await repo.create('bakery-owner', SAMPLE_BAKERY);
  await repo.publish('bakery-owner', bakery.id);
  const handy = await repo.create('handy-owner', SAMPLE_HANDYMAN);
  await repo.publish('handy-owner', handy.id);
  return { repo, bakeryId: bakery.id, handyId: handy.id };
}

const grabbed: { refresh: () => Promise<void> } = { refresh: async () => {} };
function GrabRefresh() {
  const { refresh } = useListings();
  React.useEffect(() => { grabbed.refresh = refresh; }, [refresh]);
  return null;
}
const refreshFn = () => grabbed.refresh();
const mount = (repo: MemoryListingRepo, ui: React.ReactElement) =>
  render(
    <AppStateProvider>
      <ListingsSourceProvider repo={repo}>
        <GrabRefresh />
        {ui}
      </ListingsSourceProvider>
    </AppStateProvider>,
  );

async function changeZip(zip: string) {
  await fireEvent.press(screen.getByRole('button', { name: 'Change ZIP' }));
  await fireEvent.changeText(screen.getByLabelText('ZIP code'), zip);
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
}

beforeEach(() => mockPush.mockClear());

describe('Business listings in the app', () => {
  it('a shopper inside the service area sees the mobile service and the nearby storefront', async () => {
    const { repo, handyId, bakeryId } = await seeded();
    await mount(repo, <TodayScreen />);
    await changeZip('20850');
    const handy = await screen.findByTestId(`card-${handyId}-area`);
    expect(within(handy).getByText(/Sample Handyman Service · Serves your area/)).toBeTruthy();
    expect(within(handy).getByText('Listed by the business')).toBeTruthy();
    expect(within(handy).getByText('Ask before you pay.')).toBeTruthy();
    const bakery = screen.getByTestId(`card-${bakeryId}-store`);
    expect(within(bakery).getByText(/Sample Bakery · Potomac · \d+\.\d mi/)).toBeTruthy();
  });

  it('a shopper outside the area sees neither', async () => {
    const { repo } = await seeded();
    await mount(repo, <TodayScreen />);
    await changeZip('21201');
    expect(screen.queryByText(/Sample Handyman Service/)).toBeNull();
    expect(screen.queryByText(/Sample Bakery/)).toBeNull();
  });

  it('a ZIP next to but not in the service area does not see the mobile service', async () => {
    const { repo } = await seeded();
    await mount(repo, <TodayScreen />);
    await changeZip('20878');
    expect(screen.queryByText(/Sample Handyman Service/)).toBeNull();
  });

  it('a paused deal is gone after refresh, and back after resume', async () => {
    const { repo, bakeryId } = await seeded();
    await mount(repo, <TodayScreen />);
    await changeZip('20850');
    expect(await screen.findByTestId(`card-${bakeryId}-store`)).toBeTruthy();
    await repo.pause('bakery-owner', bakeryId);
    await act(async () => { await refreshFn(); });
    expect(screen.queryByTestId(`card-${bakeryId}-store`)).toBeNull();
    await repo.resume('bakery-owner', bakeryId);
    await act(async () => { await refreshFn(); });
    expect(screen.getByTestId(`card-${bakeryId}-store`)).toBeTruthy();
  });

  it('an edit shows up after refresh', async () => {
    const { repo, handyId } = await seeded();
    await mount(repo, <TodayScreen />);
    await changeZip('20850');
    await repo.update('handy-owner', handyId, { ...SAMPLE_HANDYMAN, savings: '20% off labor' });
    await act(async () => { await refreshFn(); });
    expect(screen.getByText('20% off labor')).toBeTruthy();
  });

  it('tapping a business card opens that business', async () => {
    const { repo, handyId } = await seeded();
    await mount(repo, <TodayScreen />);
    await changeZip('20850');
    await fireEvent.press(await screen.findByTestId(`card-${handyId}-area`));
    expect(mockPush).toHaveBeenCalledWith(`/deal/${handyId}/area`);
  });

  it('the business detail shows its own deal, without the street for a comes-to-you business', async () => {
    const { repo, handyId } = await seeded();
    await mount(repo, <DealDetailScreen offerId={handyId} storeId="area" />);
    expect(await screen.findByText('15% off labor')).toBeTruthy();
    expect(screen.getByText('Sample Handyman Service')).toBeTruthy();
    expect(screen.getByText('Serves your area')).toBeTruthy();
    expect(screen.getByText('Listed by the business')).toBeTruthy();
    expect(screen.queryByText(/12 Sample Ct/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Call (301) 555-0188' })).toBeTruthy();
  });

  it('a storefront detail shows its address', async () => {
    const { repo, bakeryId } = await seeded();
    await mount(repo, <DealDetailScreen offerId={bakeryId} storeId="store" />);
    expect(await screen.findByText('10% off baked goods')).toBeTruthy();
    expect(screen.getByText(/45 Sample Rd, Potomac, MD/)).toBeTruthy();
  });

  it('an online business shows for every ZIP under Nationwide offers, marked Online', async () => {
    const repo = new MemoryListingRepo();
    const o = await repo.create('online-owner', SAMPLE_ONLINE);
    await repo.publish('online-owner', o.id);
    await mount(repo, <TodayScreen />);
    for (const zip of ['20850', '21201']) {
      await changeZip(zip);
      const card = await screen.findByTestId(`card-${o.id}-online`);
      expect(within(card).getByText('10% off orders')).toBeTruthy();
      expect(within(card).getByText(/Sample Online Pharmacy · Online/)).toBeTruthy();
      expect(within(card).getByText('Listed by the business')).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId(`card-${o.id}-online`));
    expect(mockPush).toHaveBeenCalledWith(`/deal/${o.id}/online`);
  });

  it('an online business detail shows the deal and phone, never the street', async () => {
    const repo = new MemoryListingRepo();
    const o = await repo.create('online-owner', SAMPLE_ONLINE);
    await repo.publish('online-owner', o.id);
    await mount(repo, <DealDetailScreen offerId={o.id} storeId="online" />);
    expect(await screen.findByText('10% off orders')).toBeTruthy();
    expect(screen.getByText('Online')).toBeTruthy();
    expect(screen.queryByText(/9 Sample Way/)).toBeNull();
    expect(screen.getByText('Enter code WAYPOINT60 at checkout.')).toBeTruthy();
  });
});

describe('Listing photos for shoppers', () => {
  const PHOTO_BASE = 'https://jdedulnhjbgeobvaqedj.supabase.co/storage/v1/object/public/listing-photos/';
  async function withPhotos(photos: string[]) {
    const repo = new MemoryListingRepo();
    const b = await repo.create('bakery-owner', { ...SAMPLE_BAKERY, photos });
    await repo.publish('bakery-owner', b.id);
    return { repo, id: b.id };
  }

  it("the deal card shows the business's first photo", async () => {
    const { repo, id } = await withPhotos(['bakery-owner/a.jpg', 'bakery-owner/b.jpg']);
    await mount(repo, <TodayScreen />);
    const card = await screen.findByTestId(`card-${id}-store`);
    const img = within(card).getByLabelText('Photo from Sample Bakery');
    expect(img.props.source).toEqual({ uri: `${PHOTO_BASE}bakery-owner/a.jpg` });
  });

  it('a deal without photos shows no picture', async () => {
    const { repo, id } = await withPhotos([]);
    await mount(repo, <TodayScreen />);
    const card = await screen.findByTestId(`card-${id}-store`);
    expect(within(card).queryByLabelText(/^Photo/)).toBeNull();
  });

  it("the deal's page shows every photo", async () => {
    const { repo, id } = await withPhotos(['bakery-owner/a.jpg', 'bakery-owner/b.jpg', 'bakery-owner/c.jpg']);
    await mount(repo, <DealDetailScreen offerId={id} storeId="store" />);
    for (const n of [1, 2, 3]) expect(await screen.findByLabelText(`Photo ${n} of 3 from Sample Bakery`)).toBeTruthy();
  });
});
