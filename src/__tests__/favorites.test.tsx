import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SampleAppStateProvider as AppStateProvider } from '../testing/SampleAppState';
import { TodayScreen } from '../screens/TodayScreen';
import { SavedScreen } from '../screens/SavedScreen';
import { DeviceFavoritesStore, MemoryFavoritesStore, type Favorite } from '../state/stores';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
beforeEach(() => mockPush.mockClear());

const HILL = 'o-hillside-tuesday-s-hillside-potomac';

async function today(view: 'list' | 'cards', favorites = new MemoryFavoritesStore()) {
  await render(
    <AppStateProvider profile={{ zip: '20854', bracket: '65+', held: [], dealView: view }} favoritesStore={favorites}>
      <TodayScreen />
    </AppStateProvider>,
  );
  return favorites;
}

describe('Favorites: a heart on every deal', () => {
  it('a heart on a list row saves the deal, and tapping again removes it', async () => {
    const favs = await today('list');
    const row = await screen.findByTestId(`row-${HILL}`);
    await fireEvent.press(within(row).getByRole('button', { name: /^Save .+ to favorites$/ }));
    expect(within(row).getByRole('button', { name: /^Remove .+ from favorites$/ })).toBeTruthy();
    expect((await favs.load()).map((f) => f.key)).toEqual(['o-hillside-tuesday|s-hillside-potomac']);
    await fireEvent.press(within(row).getByRole('button', { name: /^Remove .+ from favorites$/ }));
    expect(await favs.load()).toEqual([]);
  });

  it('tapping the heart does not open the deal', async () => {
    await today('list');
    const row = await screen.findByTestId(`row-${HILL}`);
    await fireEvent.press(within(row).getByRole('button', { name: /^Save .+ to favorites$/ }));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('cards have the heart too', async () => {
    await today('cards');
    const card = await screen.findByTestId(`card-${HILL}`);
    await fireEvent.press(within(card).getByRole('button', { name: /^Save .+ to favorites$/ }));
    expect(within(card).getByRole('button', { name: /^Remove .+ from favorites$/ })).toBeTruthy();
  });

  it('a saved deal shows its filled heart when the app opens again', async () => {
    const favs = new MemoryFavoritesStore();
    await favs.save([{ key: 'o-hillside-tuesday|s-hillside-potomac', offerId: 'o-hillside-tuesday', storeId: 's-hillside-potomac', savings: '15% off groceries', business: 'Hillside', place: 'Potomac', savedAt: '2026-12-04T12:00:00Z' }]);
    await today('list', favs);
    const row = await screen.findByTestId(`row-${HILL}`);
    expect(within(row).getByRole('button', { name: /^Remove .+ from favorites$/ })).toBeTruthy();
  });
});

describe('The Saved tab', () => {
  const saved = async (list: Favorite[]) => {
    const favs = new MemoryFavoritesStore();
    await favs.save(list);
    await render(<AppStateProvider favoritesStore={favs}><SavedScreen /></AppStateProvider>);
    return favs;
  };
  const FAV: Favorite = { key: 'o-hillside-tuesday|s-hillside-potomac', offerId: 'o-hillside-tuesday', storeId: 's-hillside-potomac', savings: '15% off groceries', business: 'Hillside Market', place: 'Potomac · 1.2 mi', savedAt: '2026-12-04T12:00:00Z' };

  it('says how to save deals when there are none', async () => {
    await saved([]);
    expect(await screen.findByText('Tap the heart on any deal to save it here.')).toBeTruthy();
  });

  it('lists saved deals; tapping one opens it', async () => {
    await saved([FAV]);
    await fireEvent.press(await screen.findByText('15% off groceries'));
    expect(mockPush).toHaveBeenCalledWith('/deal/o-hillside-tuesday/s-hillside-potomac');
    expect(screen.getByText('Hillside Market · Potomac · 1.2 mi')).toBeTruthy();
  });

  it('the heart removes a deal from the list', async () => {
    const favs = await saved([FAV]);
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove Hillside Market from favorites' }));
    expect(await screen.findByText('Tap the heart on any deal to save it here.')).toBeTruthy();
    expect(await favs.load()).toEqual([]);
  });

  it('newest saved is first', async () => {
    const older = { ...FAV, key: 'a|online', offerId: 'a', storeId: null, savings: 'Older deal', savedAt: '2026-12-01T00:00:00Z' };
    await saved([older, FAV]);
    const texts = (await screen.findAllByTestId(/^saved-/)).map((n) => n.props.testID);
    expect(texts).toEqual(['saved-o-hillside-tuesday|s-hillside-potomac', 'saved-a|online']);
  });
});

describe('Favorites are kept on the phone', () => {
  const mem = new Map<string, string>();
  beforeAll(() => { (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }; });
  afterAll(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

  it('round-trips, and a damaged save starts empty', async () => {
    const s = new DeviceFavoritesStore();
    expect(await s.load()).toEqual([]);
    const list: Favorite[] = [{ key: 'x|online', offerId: 'x', storeId: null, savings: 'S', business: 'B', place: 'Nationwide', savedAt: '2026-12-04T00:00:00Z' }];
    await s.save(list);
    expect(await new DeviceFavoritesStore().load()).toEqual(list);
    mem.set('waypoint.favorites.v1', '{bad');
    expect(await s.load()).toEqual([]);
  });
});

describe('Saving from the deal page', () => {
  it('the deal page has the heart, and saving there shows in Saved', async () => {
    const { DealDetailScreen } = require('../screens/DealDetailScreen');
    const favs = new MemoryFavoritesStore();
    await render(<AppStateProvider favoritesStore={favs}><DealDetailScreen offerId="o-hillside-tuesday" storeId="s-hillside-potomac" /></AppStateProvider>);
    await fireEvent.press(await screen.findByRole('button', { name: 'Save Hillside Market to favorites' }));
    expect((await favs.load())[0]).toMatchObject({ offerId: 'o-hillside-tuesday', storeId: 's-hillside-potomac', business: 'Hillside Market', place: 'Potomac' });
  });
});
