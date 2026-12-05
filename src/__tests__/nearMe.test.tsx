import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PublicListing } from '../../shared/listings/types';
import { NATIONWIDE_CATALOG } from '../data/nationwide';
import type { Store } from '../domain/types';
import { SearchScreen } from '../screens/SearchScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { AppStateProvider } from '../state/AppState';
import { ListingsSourceProvider } from '../state/ListingsSource';
import type { Fix, LocationSource } from '../state/location';
import type { Area, NearbySource, Place } from '../state/nearby';
import { MemoryProfileStore, MemoryReportsStore, type Profile } from '../state/stores';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));

const TUESDAY = '2026-12-08T12:00:00-05:00'; // Ross's day
const ME: Profile = { zip: '20854', bracket: '65+', held: [] };
const POTOMAC = { lat: 39.032, lng: -77.211 };

const ross = (id: string, city: string, lat: number): Store =>
  ({ id, brandId: 'ross', address: '1 Sample St', city, state: 'MD', zip: '', lat, lng: POTOMAC.lng, phone: '' });
// About 4, 7 and 18 miles north of Potomac.
const STORES = [ross('ross:4', 'Rockville', POTOMAC.lat + 0.058), ross('ross:7', 'Gaithersburg', POTOMAC.lat + 0.1), ross('ross:18', 'Frederick', POTOMAC.lat + 0.26)];

/** Stands in for Supabase: every place is in 20854, and the same stores come back (the app applies the distance). */
class FakeNearby implements NearbySource {
  calls: { place: Place; miles: number }[] = [];
  async load(place: Place, miles: number): Promise<Area> {
    this.calls.push({ place, miles });
    const centre = place.kind === 'here' ? { lat: place.lat, lng: place.lng } : POTOMAC;
    return { centre, zip: '20854', stores: STORES };
  }
}

class FakeLocation implements LocationSource {
  asked: boolean[] = [];
  constructor(public answer: Fix) {}
  async current({ ask }: { ask: boolean }): Promise<Fix> {
    this.asked.push(ask);
    return this.answer;
  }
}

const AT_HOME: Fix = { ok: true, lat: 39.034567, lng: -77.212345 };

async function show(opts: { profile?: Profile; location?: LocationSource; nearby?: FakeNearby; repo?: ReturnType<typeof listingsRepo> } = {}) {
  const profileStore = new MemoryProfileStore(opts.profile ?? ME);
  const nearby = opts.nearby ?? new FakeNearby();
  const repo = opts.repo ?? listingsRepo();
  await render(
    <AppStateProvider catalog={NATIONWIDE_CATALOG} profileStore={profileStore} reportsStore={new MemoryReportsStore()} nearby={nearby} location={opts.location} now={TUESDAY}>
      <ListingsSourceProvider repo={repo}><TodayScreen /></ListingsSourceProvider>
    </AppStateProvider>,
  );
  return { profileStore, nearby, repo };
}

function listingsRepo() {
  return {
    liveListings: jest.fn(async (): Promise<PublicListing[]> => []),
    listingsNear: jest.fn(async (_lat: number, _lng: number, _miles: number): Promise<PublicListing[]> => []),
  };
}

const radio = (name: string) => screen.getByRole('radio', { name });

describe('Distance: within 5, 10 or 25 miles', () => {
  it('starts at 10 miles: the 7-mile store shows, the 18-mile store does not', async () => {
    await show();
    expect(await screen.findByText(/Gaithersburg · /)).toBeTruthy();
    expect(radio('10 miles').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.queryByText(/Frederick · /)).toBeNull();
  });

  it('25 miles reaches the farther store, asks for stores that far, and is remembered', async () => {
    const { nearby, profileStore } = await show();
    await screen.findByText(/Gaithersburg · /);
    await fireEvent.press(radio('25 miles'));
    expect(await screen.findByText(/Frederick · /)).toBeTruthy();
    expect(nearby.calls.at(-1)).toEqual({ place: { kind: 'zip', zip: '20854' }, miles: 25 });
    expect(profileStore.current().miles).toBe(25);
  });

  it('5 miles keeps only the closest store', async () => {
    await show({ profile: { ...ME, miles: 5 } });
    expect(await screen.findByText(/Rockville · /)).toBeTruthy();
    expect(radio('5 miles').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.queryByText(/Gaithersburg · /)).toBeNull();
  });

  it("asks only for the businesses near the shopper's place, again when the distance changes", async () => {
    const { repo } = await show();
    await screen.findByText(/Gaithersburg · /);
    expect(repo.listingsNear).toHaveBeenCalledWith(POTOMAC.lat, POTOMAC.lng, 10);
    await fireEvent.press(radio('25 miles'));
    await screen.findByText(/Frederick · /);
    expect(repo.listingsNear).toHaveBeenLastCalledWith(POTOMAC.lat, POTOMAC.lng, 25);
    expect(repo.liveListings).not.toHaveBeenCalled();
  });
});

describe('Use my location', () => {
  it('explains first, then uses the phone, rounded to about half a mile, and never saves the position', async () => {
    const location = new FakeLocation(AT_HOME);
    const { nearby, profileStore } = await show({ location });
    await screen.findByText('Near 20854');
    await fireEvent.press(screen.getByRole('button', { name: 'Use my location' }));
    expect(screen.getByText(/only to find deals near you/)).toBeTruthy();
    expect(location.asked).toEqual([]); // nothing asked until they continue
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Near you (20854)')).toBeTruthy();
    expect(location.asked).toEqual([true]);
    expect(nearby.calls.at(-1)).toEqual({ place: { kind: 'here', lat: 39.03, lng: -77.21 }, miles: 10 });
    expect(profileStore.current().nearMe).toBe(true);
    expect(JSON.stringify(profileStore.current())).not.toMatch(/39\.0|77\.2/);
  });

  it('"Not now" asks nothing and changes nothing', async () => {
    const location = new FakeLocation(AT_HOME);
    await show({ location });
    await fireEvent.press(await screen.findByRole('button', { name: 'Use my location' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    expect(location.asked).toEqual([]);
    expect(screen.getByText('Near 20854')).toBeTruthy();
  });

  it('when the shopper says no, the ZIP keeps working and the app says how to turn it on', async () => {
    const location = new FakeLocation({ ok: false, reason: 'denied' });
    const { nearby, profileStore } = await show({ location });
    await fireEvent.press(await screen.findByRole('button', { name: 'Use my location' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/allow location for Waypoint in your phone's Settings/)).toBeTruthy();
    expect(screen.getByText('Near 20854')).toBeTruthy();
    expect(screen.getByText(/Gaithersburg · /)).toBeTruthy();
    expect(nearby.calls.every((c) => c.place.kind === 'zip')).toBe(true);
    expect(profileStore.current().nearMe).toBeUndefined();
  });

  it('when the phone cannot find itself, it says so and keeps the ZIP', async () => {
    await show({ location: new FakeLocation({ ok: false, reason: 'unavailable' }) });
    await fireEvent.press(await screen.findByRole('button', { name: 'Use my location' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/couldn't find your location just now/)).toBeTruthy();
  });

  it('when location is switched off for the whole phone, it says so plainly and keeps the ZIP', async () => {
    await show({ location: new FakeLocation({ ok: false, reason: 'off' }) });
    await fireEvent.press(await screen.findByRole('button', { name: 'Use my location' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/Location is turned off on this phone/)).toBeTruthy();
    expect(screen.getByText('Near 20854')).toBeTruthy();
  });

  it('next time the app opens, it reads the position again without a prompt', async () => {
    const location = new FakeLocation(AT_HOME);
    await show({ profile: { ...ME, nearMe: true }, location });
    expect(await screen.findByText('Near you (20854)')).toBeTruthy();
    expect(location.asked).toEqual([false]);
  });

  it('if permission was taken away since, it quietly falls back to the ZIP', async () => {
    await show({ profile: { ...ME, nearMe: true }, location: new FakeLocation({ ok: false, reason: 'denied' }) });
    expect(await screen.findByText('Near 20854')).toBeTruthy();
    expect(await screen.findByText(/Gaithersburg · /)).toBeTruthy();
  });

  it('"Use my ZIP code instead" goes back to the ZIP and forgets the choice', async () => {
    const { profileStore } = await show({ profile: { ...ME, nearMe: true }, location: new FakeLocation(AT_HOME) });
    await fireEvent.press(await screen.findByRole('button', { name: 'Use my ZIP code instead' }));
    expect(await screen.findByText('Near 20854')).toBeTruthy();
    expect(profileStore.current().nearMe).toBeUndefined();
  });
});

describe('Search near me', () => {
  const showSearch = async (profile: Profile = ME, location?: LocationSource) => {
    await render(
      <AppStateProvider catalog={NATIONWIDE_CATALOG} profileStore={new MemoryProfileStore(profile)} reportsStore={new MemoryReportsStore()} nearby={new FakeNearby()} location={location} now={TUESDAY}>
        <ListingsSourceProvider repo={listingsRepo()}><SearchScreen /></ListingsSourceProvider>
      </AppStateProvider>,
    );
  };

  it('finds a store by the kind of place, from the phone\'s location', async () => {
    await showSearch({ ...ME, nearMe: true }, new FakeLocation(AT_HOME));
    await screen.findByText('Near you (20854)');
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'clothes');
    expect(await screen.findByText(/Gaithersburg · /)).toBeTruthy();
    expect(screen.queryByText(/Frederick · /)).toBeNull();
  });

  it('when nothing matches nearby, offers the next distance up and finds it there', async () => {
    await showSearch({ ...ME, miles: 5 });
    await screen.findByText('Near 20854');
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'Gaithersburg');
    expect(screen.getByText('No deals match "Gaithersburg" within 5 miles near 20854.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try 10 miles' }));
    expect(await screen.findByText(/Gaithersburg · /)).toBeTruthy();
  });

  it('at 25 miles there is no wider distance to offer', async () => {
    await showSearch({ ...ME, miles: 25 });
    await screen.findByText('Near 20854');
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'zzz');
    expect(screen.queryByRole('button', { name: /^Try \d+ miles/ })).toBeNull();
  });
});

describe('Map', () => {
  const toMap = async () => {
    await screen.findByText(/Gaithersburg · /);
    await fireEvent.press(radio('Map'));
  };

  it('shows the same stores as the list, as pins inside the distance ring', async () => {
    await show();
    const listed = ['Frederick', 'Gaithersburg', 'Rockville'].filter((c) => screen.queryByText(new RegExp(`${c} · `)));
    await toMap();
    expect(screen.getByLabelText('Map of 2 stores. The list shows the same deals.')).toBeTruthy();
    expect(screen.getByTestId('distance-ring').props.radius).toBeCloseTo(10 * 1609.34);
    const pins = screen.getAllByRole('button', { name: /^Ross Dress for Less, / }).map((p) => String(p.props.accessibilityLabel).split(', ')[1]).sort();
    expect(pins).toEqual(listed);
    expect(screen.queryByText('Reported working nearby')).toBeNull();
  });

  it('tapping a pin shows that store and its deal, and See deal opens it', async () => {
    mockPush.mockClear();
    await show();
    await toMap();
    expect(screen.getByText("Tap a pin to see that store's deals.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Ross Dress for Less, Gaithersburg, \d+\.\d miles, 1 deal$/ }));
    expect(screen.getByTestId('map-card')).toBeTruthy();
    expect(screen.getByText('Not confirmed here yet. Ask before you pay.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^See deal: / }));
    expect(mockPush).toHaveBeenCalledWith('/deal/ross-tuesday/ross:7');
  });

  it('a wider distance adds the farther store and widens the ring', async () => {
    await show();
    await toMap();
    await fireEvent.press(radio('25 miles'));
    expect(await screen.findByLabelText('Map of 3 stores. The list shows the same deals.')).toBeTruthy();
    expect(screen.getByTestId('distance-ring').props.radius).toBeCloseTo(25 * 1609.34);
  });

  it('says that offers with no store are in the list', async () => {
    await show();
    await toMap();
    // Nearby lists stores; the Shell offers under Gas have no store of their own.
    await fireEvent.press(screen.getByRole('button', { name: 'Gas' }));
    expect(screen.getByText(/more offers have no store on the map .* Switch to List to see them\./)).toBeTruthy();
    await fireEvent.press(radio('List'));
    expect(screen.getByText('Nationwide offers')).toBeTruthy();
  });

  it('measures from the phone when Near me is on', async () => {
    await show({ profile: { ...ME, nearMe: true }, location: new FakeLocation(AT_HOME) });
    await screen.findByText('Near you (20854)');
    await toMap();
    expect(screen.getByTestId('distance-ring').props.center).toEqual({ latitude: 39.03, longitude: -77.21 });
  });
});

describe('Map: stores at the same shopping center', () => {
  it('share one pin; tapping it lists each store with its own See deal', async () => {
    mockPush.mockClear();
    const amc: Store = { ...ross('amc:7', 'Gaithersburg', POTOMAC.lat + 0.101), brandId: 'amc' };
    const nearby = new FakeNearby();
    nearby.load = async (place: Place, miles: number) => {
      nearby.calls.push({ place, miles });
      return { centre: POTOMAC, zip: '20854', stores: [...STORES, amc] };
    };
    await show({ nearby });
    await screen.findAllByText(/Gaithersburg · /);
    await fireEvent.press(radio('Map'));
    expect(screen.getByLabelText('Map of 3 stores. The list shows the same deals.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^2 stores: Ross Dress for Less and AMC Theatres, Gaithersburg, / }));
    await fireEvent.press(screen.getByRole('button', { name: /^See deal: AMC Theatres, / }));
    expect(mockPush).toHaveBeenCalledWith('/deal/amc-senior-ticket/amc:7');
  });
});

describe('Search on the map', () => {
  it('shows only the matching stores as pins', async () => {
    await render(
      <AppStateProvider catalog={NATIONWIDE_CATALOG} profileStore={new MemoryProfileStore({ ...ME, miles: 25 })} reportsStore={new MemoryReportsStore()} nearby={new FakeNearby()} now={TUESDAY}>
        <ListingsSourceProvider repo={listingsRepo()}><SearchScreen /></ListingsSourceProvider>
      </AppStateProvider>,
    );
    await screen.findByText('Near 20854');
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'Frederick');
    await fireEvent.press(radio('Map'));
    expect(screen.getByLabelText('Map of 1 store. The list shows the same deals.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Ross Dress for Less, Frederick, / })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'zzz');
    expect(screen.getByText('No stores match "zzz" within 25 miles.')).toBeTruthy();
  });
});

describe('A deal that moves to real stores once its chain is listed', () => {
  const michaels: Store = { ...ross('michaels:1', 'Rockville', POTOMAC.lat + 0.05), brandId: 'michaels' };
  class ListedNearby extends FakeNearby {
    constructor(private chains: string[]) { super(); }
    async load(place: Place, miles: number): Promise<Area> {
      const a = await super.load(place, miles);
      return { ...a, stores: [...a.stores, michaels] };
    }
    async chainsWithStores() { return this.chains; }
  }

  it('Michaels shows company-wide while its stores are not listed', async () => {
    await show({ nearby: new ListedNearby(['ross']) });
    await screen.findByText(/Gaithersburg · /);
    expect(screen.queryByText(/^Michaels · Rockville/)).toBeNull();
    expect(screen.getAllByText(/Michaels/).length).toBeGreaterThan(0); // under Nationwide offers
  });

  it('once Michaels stores are listed, the deal shows at the nearby store and asks for its stores', async () => {
    const nearby = new ListedNearby(['ross', 'michaels']);
    await show({ nearby });
    expect(await screen.findByText(/^Michaels · Rockville · \d+\.\d mi/)).toBeTruthy();
    expect(nearby.calls.length).toBeGreaterThan(0);
    await fireEvent.press(radio('Map'));
    expect(screen.getByRole('button', { name: /^Michaels, Rockville, / })).toBeTruthy();
  });
});

describe('Found on a real phone: Search opened before any ZIP code was saved', () => {
  const NO_ZIP = { held: [] } as unknown as Profile;
  const showSearch = async (location?: LocationSource) => {
    const profileStore = new MemoryProfileStore(NO_ZIP);
    await render(
      <AppStateProvider catalog={NATIONWIDE_CATALOG} profileStore={profileStore} reportsStore={new MemoryReportsStore()} nearby={new FakeNearby()} location={location} now={TUESDAY}>
        <ListingsSourceProvider repo={listingsRepo()}><SearchScreen /></ListingsSourceProvider>
      </AppStateProvider>,
    );
    return profileStore;
  };

  it('asks for a ZIP code instead of showing "near ." with nothing', async () => {
    await showSearch();
    expect(await screen.findByLabelText('ZIP code')).toBeTruthy();
    expect(screen.getByText('Enter your ZIP code, or use your location, to see deals.')).toBeTruthy();
    expect(screen.queryByText(/near \./)).toBeNull();
  });

  it('when location cannot be found and there is no ZIP code, says to enter one', async () => {
    await showSearch(new FakeLocation({ ok: false, reason: 'unavailable' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Use my location' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue' }));
    expect(await screen.findByText("We couldn't find your location just now. Enter your ZIP code to see deals.")).toBeTruthy();
    expect(screen.queryByText(/near \./)).toBeNull();
  });

  it('typing a ZIP code there shows deals near it', async () => {
    const store = await showSearch();
    await fireEvent.changeText(await screen.findByLabelText('ZIP code'), '20854');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByText('Near 20854')).toBeTruthy();
    expect(store.current().zip).toBe('20854');
  });
});

describe('List, cards or map: the shopper chooses, and Waypoint remembers', () => {
  it('starts as a short list: one row per deal, with the saving and where it is', async () => {
    await show();
    const row = await screen.findByTestId('row-ross-tuesday-ross:4');
    expect(row).toBeTruthy();
    expect(screen.queryByTestId('card-ross-tuesday-ross:4')).toBeNull();
    expect(screen.getByRole('radio', { name: 'List' }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it('Cards shows the large tiles, and the choice is saved for next time', async () => {
    const { profileStore } = await show();
    await fireEvent.press(await screen.findByRole('radio', { name: 'Cards' }));
    expect(await screen.findByTestId('card-ross-tuesday-ross:4')).toBeTruthy();
    expect(profileStore.current().dealView).toBe('cards');
  });

  it('a saved choice is used when the app opens again', async () => {
    await show({ profile: { ...ME, dealView: 'cards' } });
    expect(await screen.findByTestId('card-ross-tuesday-ross:4')).toBeTruthy();
  });

  it('Map is one of the three choices', async () => {
    await show();
    expect(await screen.findByRole('radio', { name: 'Map' })).toBeTruthy();
  });

  it('tapping a row opens the deal', async () => {
    await show();
    await fireEvent.press(await screen.findByTestId('row-ross-tuesday-ross:4'));
    expect(mockPush).toHaveBeenCalledWith('/deal/ross-tuesday/ross:4');
  });
});
