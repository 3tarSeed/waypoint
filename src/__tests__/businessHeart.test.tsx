import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { SAMPLE_BAKERY, SAMPLE_HANDYMAN, SAMPLE_ONLINE } from '../../shared/listings/sampleBusinesses';
import { SampleAppStateProvider as AppStateProvider } from '../testing/SampleAppState';
import { ListingsSourceProvider } from '../state/ListingsSource';
import { DealDetailScreen } from '../screens/DealDetailScreen';
import { MemoryFavoritesStore } from '../state/stores';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

async function open(sample: typeof SAMPLE_BAKERY, kind: 'store' | 'area' | 'online', favs = new MemoryFavoritesStore()) {
  const repo = new MemoryListingRepo();
  const l = await repo.create('owner', sample);
  await repo.publish('owner', l.id);
  await render(
    <AppStateProvider favoritesStore={favs}>
      <ListingsSourceProvider repo={repo}>
        <DealDetailScreen offerId={l.id} storeId={kind} />
      </ListingsSourceProvider>
    </AppStateProvider>,
  );
  await screen.findByText(sample.name);
  return { id: l.id, favs };
}

describe('Heart on a business listing page', () => {
  it('saves a store listing, with the same key the Today card uses, and tapping again removes it', async () => {
    const { id, favs } = await open(SAMPLE_BAKERY, 'store');
    await fireEvent.press(screen.getByRole('button', { name: `Save ${SAMPLE_BAKERY.name} to favorites` }));
    const saved = await favs.load();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ offerId: id, storeId: 'store', savings: SAMPLE_BAKERY.savings, business: SAMPLE_BAKERY.name, place: SAMPLE_BAKERY.city });
    await fireEvent.press(screen.getByRole('button', { name: `Remove ${SAMPLE_BAKERY.name} from favorites` }));
    expect(await favs.load()).toEqual([]);
  });

  it('a comes-to-you business saves as "Serves your area"', async () => {
    const { favs } = await open(SAMPLE_HANDYMAN, 'area');
    await fireEvent.press(screen.getByRole('button', { name: `Save ${SAMPLE_HANDYMAN.name} to favorites` }));
    expect((await favs.load())[0]).toMatchObject({ storeId: 'area', place: 'Serves your area' });
  });

  it('an online business saves with no store, as "Online"', async () => {
    const { favs } = await open(SAMPLE_ONLINE, 'online');
    await fireEvent.press(screen.getByRole('button', { name: `Save ${SAMPLE_ONLINE.name} to favorites` }));
    expect((await favs.load())[0]).toMatchObject({ storeId: null, place: 'Online' });
  });

  it('shows filled when the listing was already saved from Today', async () => {
    const favs = new MemoryFavoritesStore();
    const repo = new MemoryListingRepo();
    const l = await repo.create('owner', SAMPLE_BAKERY);
    await repo.publish('owner', l.id);
    await favs.save([{ key: `${l.id}|store`, offerId: l.id, storeId: 'store', savings: SAMPLE_BAKERY.savings, business: SAMPLE_BAKERY.name, place: 'Potomac · 1.0 mi', savedAt: '2026-12-06T12:00:00Z' }]);
    await render(
      <AppStateProvider favoritesStore={favs}>
        <ListingsSourceProvider repo={repo}>
          <DealDetailScreen offerId={l.id} storeId="store" />
        </ListingsSourceProvider>
      </AppStateProvider>,
    );
    expect(await screen.findByRole('button', { name: `Remove ${SAMPLE_BAKERY.name} from favorites` })).toBeTruthy();
  });
});
