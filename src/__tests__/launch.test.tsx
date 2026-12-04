import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { SAMPLE_BAKERY } from '../../shared/listings/sampleBusinesses';
import { MONTGOMERY_ZIPS } from '../../shared/listings/zips';
import { EMPTY_CATALOG } from '../domain/catalog';
import { TodayScreen } from '../screens/TodayScreen';
import { AppStateProvider } from '../state/AppState';
import { ListingsSourceProvider } from '../state/ListingsSource';
import { DeviceProfileStore, MemoryProfileStore, MemoryReportsStore, type Profile } from '../state/stores';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

// ZIP centres stand in for the server's list of every US ZIP code.
const CATALOG = { ...EMPTY_CATALOG, zipCentroids: MONTGOMERY_ZIPS };

async function launch(profileStore = new MemoryProfileStore(), repo = new MemoryListingRepo(), now?: string) {
  await render(
    <AppStateProvider catalog={CATALOG} profileStore={profileStore} reportsStore={new MemoryReportsStore()} now={now}>
      <ListingsSourceProvider repo={repo}><TodayScreen /></ListingsSourceProvider>
    </AppStateProvider>,
  );
  return profileStore;
}

describe('Launch-ready shopper app', () => {
  it('a first-time shopper gives a ZIP and age before seeing deals, and the answers are saved', async () => {
    const store = await launch();
    expect(await screen.findByText('Find discounts you can use today')).toBeTruthy();
    const show = screen.getByRole('button', { name: 'Show my deals' });
    expect(show.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Your ZIP code'), '20854');
    await fireEvent.press(screen.getByRole('button', { name: '60–64' }));
    await fireEvent.press(screen.getByRole('switch', { name: 'AARP member' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Show my deals' }));
    expect(await screen.findByText('Near 20854')).toBeTruthy();
    expect(screen.getByText('Your details: 60–64 · AARP')).toBeTruthy();
    expect(store.current()).toEqual({ zip: '20854', bracket: '60-64', held: ['AARP'] });
  });

  it('a returning shopper goes straight to their deals', async () => {
    await launch(new MemoryProfileStore({ zip: '20850', bracket: '65+', held: [] }));
    expect(await screen.findByText('Near 20850')).toBeTruthy();
    expect(screen.queryByText('Find discounts you can use today')).toBeNull();
  });

  it('changing the ZIP later is remembered too', async () => {
    const store = await launch(new MemoryProfileStore({ zip: '20850', bracket: '65+', held: [] }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Change ZIP' }));
    await fireEvent.changeText(screen.getByLabelText('ZIP code'), '20854');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(store.current().zip).toBe('20854');
  });

  it('with no company deals yet, only real business listings show, with no sample labels', async () => {
    const repo = new MemoryListingRepo();
    const b = await repo.create('owner', SAMPLE_BAKERY);
    await repo.publish('owner', b.id);
    await launch(new MemoryProfileStore({ zip: '20854', bracket: '65+', held: [] }), repo);
    expect(await screen.findByText(/Sample Bakery/)).toBeTruthy();
    expect(screen.queryByText(/Sample Diner|Hillside Market|Main Street Cinema/)).toBeNull();
    expect(screen.queryByText(/Sample data|Demo profile/)).toBeNull();
  });

  it('an empty area invites shoppers to tell local businesses about free listings', async () => {
    await launch(new MemoryProfileStore({ zip: '20854', bracket: '65+', held: [] }));
    expect(await screen.findByText(/They can list it free at gooddealahead.com/)).toBeTruthy();
  });

  it('uses the real date and time when no fixed time is given, and keeps it current', async () => {
    jest.useFakeTimers({ now: new Date('2027-03-03T15:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    try {
      const { Text } = require('react-native');
      const { useAppState } = require('../state/AppState');
      const Clock = () => <Text testID="now">{useAppState().now}</Text>;
      await render(
        <AppStateProvider catalog={EMPTY_CATALOG} profileStore={new MemoryProfileStore()} reportsStore={new MemoryReportsStore()}>
          <Clock />
        </AppStateProvider>,
      );
      expect(screen.getByTestId('now').props.children).toBe('2027-03-03T15:00:00.000Z');
      const { act } = require('@testing-library/react-native');
      await act(async () => { jest.advanceTimersByTime(60_000); });
      expect(screen.getByTestId('now').props.children).toBe('2027-03-03T15:01:00.000Z');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Saved details on the phone', () => {
  const mem = new Map<string, string>();
  beforeAll(() => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v),
    };
  });
  afterAll(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

  it('round-trips, and a damaged or missing save starts fresh', async () => {
    const s = new DeviceProfileStore();
    expect(await s.load()).toEqual({ zip: null, bracket: null, held: [] });
    const p: Profile = { zip: '20854', bracket: '55-59', held: ['AAA'] };
    await s.save(p);
    expect(await new DeviceProfileStore().load()).toEqual(p);
    const withView: Profile = { ...p, dealView: 'cards' };
    await s.save(withView);
    expect(await new DeviceProfileStore().load()).toEqual(withView);
    mem.set('waypoint.profile.v1', JSON.stringify({ ...p, dealView: 'tiles' }));
    expect((await s.load()).dealView).toBeUndefined();
    mem.set('waypoint.profile.v1', '{not json');
    expect(await s.load()).toEqual({ zip: null, bracket: null, held: [] });
  });
});

describe('Privacy policy and terms inside the app', () => {
  it('the first-time setup and the deal list both link to the policy pages', async () => {
    const { Linking } = require('react-native');
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await launch();
    await fireEvent.press(await screen.findByRole('link', { name: 'Privacy policy' }));
    expect(open).toHaveBeenLastCalledWith('https://gooddealahead.com/privacy');
    await fireEvent.changeText(screen.getByLabelText('Your ZIP code'), '20854');
    await fireEvent.press(screen.getByRole('button', { name: '60–64' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Show my deals' }));
    await fireEvent.press(await screen.findByRole('link', { name: 'Terms of service' }));
    expect(open).toHaveBeenLastCalledWith('https://gooddealahead.com/terms');
  });
});
