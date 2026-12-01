import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppStateProvider } from '../state/AppState';
import { TodayScreen } from '../screens/TodayScreen';
import { DealDetailScreen } from '../screens/DealDetailScreen';
import { storeStatus } from '../domain/evidence';
import { tabBarHeight } from '../layout';
import { seedReports, NOW } from '../data/sample';
import type { Report } from '../domain/types';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

const CINEMA = { offerId: 'o-cinema-matinee', storeId: 's-cinema-bethesda' };
const plus = (d: number) => new Date(new Date(NOW).getTime() + d * 864e5).toISOString();
const WED = '2026-12-02T12:00:00-05:00';
const wrap = (ui: React.ReactElement, now?: string) => render(<AppStateProvider now={now}>{ui}</AppStateProvider>);

describe('review fixes', () => {
  it('I1: an aged dispute still names the people who reported it', async () => {
    await wrap(<DealDetailScreen offerId={CINEMA.offerId} storeId={CINEMA.storeId} />, plus(30));
    expect(screen.getByText(/^2 people said this store didn't honor it/)).toBeTruthy();
    expect(screen.queryByText(/^0 people/)).toBeNull();
  });

  it('I2: after a restore, one new didnt report does not re-dispute', () => {
    const rs: Report[] = [
      ...seedReports,
      { userId: 'u7', ...CINEMA, outcome: 'worked', at: plus(-1), trusted: false },
      { userId: 'u8', ...CINEMA, outcome: 'worked', at: plus(-0.8), trusted: false },
      { userId: 'u9', ...CINEMA, outcome: 'didnt', reason: 'other', at: plus(-0.5), trusted: false },
    ];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, rs, NOW)).toBe('reported_working');
  });

  it('I2b: after a restore, two new didnt reports do re-dispute', () => {
    const rs: Report[] = [
      ...seedReports,
      { userId: 'u7', ...CINEMA, outcome: 'worked', at: plus(-1), trusted: false },
      { userId: 'u8', ...CINEMA, outcome: 'worked', at: plus(-0.8), trusted: false },
      { userId: 'u9', ...CINEMA, outcome: 'didnt', reason: 'other', at: plus(-0.5), trusted: false },
      { userId: 'u10', ...CINEMA, outcome: 'didnt', reason: 'other', at: plus(-0.4), trusted: false },
    ];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, rs, NOW)).toBe('disputed');
  });

  it('I3: tab bar grows with text size', () => {
    expect(tabBarHeight(1, 0)).toBeGreaterThanOrEqual(56);
    expect(tabBarHeight(2, 0)).toBeGreaterThan(tabBarHeight(1, 0) + 20);
    expect(tabBarHeight(1, 34)).toBe(tabBarHeight(1, 0) + 34);
  });

  it('I4: Today keeps taps when the keyboard is open', async () => {
    await wrap(<TodayScreen />);
    expect(screen.getByTestId('today-scroll').props.keyboardShouldPersistTaps).toBe('handled');
  });

  it('M1: no empty-state message on the Travel filter at 20854', async () => {
    await wrap(<TodayScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Travel' }));
    expect(screen.queryByText("We haven't confirmed any nearby deals yet.")).toBeNull();
  });

  it('M1b: no empty-state message at 20854 on Wednesday', async () => {
    await wrap(<TodayScreen />, WED);
    expect(screen.queryByText("We haven't confirmed any nearby deals yet.")).toBeNull();
  });

  it('M2: empty-state text does not promise nationwide offers that are not there', async () => {
    await wrap(<TodayScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Change demo profile' }));
    await fireEvent.press(screen.getByRole('button', { name: '50–54' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Change ZIP' }));
    await fireEvent.changeText(screen.getByLabelText('ZIP code'), '99999');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByText(/Nationwide offers are below/)).toBeNull();
    expect(screen.queryByText('Nationwide offers')).toBeNull();
  });

  it('M3: detail says Not available today on Wednesday', async () => {
    await wrap(<DealDetailScreen offerId="o-diner-lunch" storeId="s-diner-rockville" />, WED);
    expect(screen.getByText('Not available today')).toBeTruthy();
  });

  it('M4: step numbers are not fixed-size boxes', async () => {
    await wrap(<DealDetailScreen offerId="o-diner-lunch" storeId="s-diner-rockville" />);
    const num = screen.getAllByTestId('step-num')[0];
    const style = Object.assign({}, ...[num.props.style].flat());
    expect(style.width).toBeUndefined();
    expect(style.minWidth).toBeGreaterThanOrEqual(30);
  });
});

describe('dispute persistence (Adam repro)', () => {
  it('a disputer changing their report to "worked" does not lift the dispute', () => {
    const rs: Report[] = [...seedReports, { userId: 'u1', ...CINEMA, outcome: 'worked', at: plus(-1), trusted: false }];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, rs, NOW)).toBe('disputed');
  });

  it('both disputers changing to "worked" still does not lift it; two other shoppers do', () => {
    const flipped: Report[] = [
      ...seedReports,
      { userId: 'u1', ...CINEMA, outcome: 'worked', at: plus(-1), trusted: false },
      { userId: 'u2', ...CINEMA, outcome: 'worked', at: plus(-0.9), trusted: true },
    ];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, flipped, NOW)).toBe('disputed');
    const restored: Report[] = [
      ...flipped,
      { userId: 'u7', ...CINEMA, outcome: 'worked', at: plus(-0.5), trusted: false },
      { userId: 'u8', ...CINEMA, outcome: 'worked', at: plus(-0.4), trusted: false },
    ];
    expect(storeStatus(CINEMA.offerId, CINEMA.storeId, restored, NOW)).toBe('reported_working');
  });

  it('a report changed before any dispute opened does not help open one later', () => {
    const HILL = { offerId: 'o-hillside-tuesday', storeId: 's-hillside-potomac' };
    const rs: Report[] = [
      { userId: 'a', ...HILL, outcome: 'didnt', reason: 'other', at: plus(-5), trusted: false },
      { userId: 'a', ...HILL, outcome: 'worked', at: plus(-4), trusted: false },
      { userId: 'b', ...HILL, outcome: 'didnt', reason: 'other', at: plus(-3), trusted: false },
    ];
    expect(storeStatus(HILL.offerId, HILL.storeId, rs, NOW)).not.toBe('disputed');
  });

  it('the app keeps report history; my changed report still counts once', async () => {
    const { renderHook, act } = require('@testing-library/react-native');
    const { useAppState } = require('../state/AppState');
    const { latestReports } = require('../domain/evidence');
    const { result } = await renderHook(() => useAppState(), { wrapper: ({ children }: { children: React.ReactNode }) => <AppStateProvider>{children}</AppStateProvider> });
    await act(async () => { result.current.addReport({ ...CINEMA, outcome: 'didnt', reason: 'other' }); });
    await act(async () => { result.current.addReport({ ...CINEMA, outcome: 'worked' }); });
    const mine = result.current.reports.filter((r: Report) => r.userId === 'me');
    expect(mine).toHaveLength(2);
    expect(latestReports(mine)).toHaveLength(1);
  });
});

describe('walkthrough labeling', () => {
  it('Today says the businesses are fictional', async () => {
    await wrap(<TodayScreen />);
    expect(screen.getByText('Sample data: these businesses and offers are fictional.')).toBeTruthy();
  });
  it('detail says the business is fictional', async () => {
    await wrap(<DealDetailScreen offerId="o-diner-lunch" storeId="s-diner-rockville" />);
    expect(screen.getByText('Sample data: this business and offer are fictional.')).toBeTruthy();
  });
});
