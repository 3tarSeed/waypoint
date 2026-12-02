import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { NATIONWIDE_CATALOG } from '../data/nationwide';
import { brandIn } from '../domain/catalog';
import { DealDetailScreen } from '../screens/DealDetailScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { AppStateProvider } from '../state/AppState';
import { ListingsSourceProvider } from '../state/ListingsSource';
import { MemoryProfileStore, MemoryReportsStore, type Profile } from '../state/stores';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

const TUESDAY = '2026-12-08T12:00:00-05:00';
const WEDNESDAY = '2026-12-09T12:00:00-05:00';
const ME: Profile = { zip: '20854', bracket: '65+', held: [] };

const show = (ui: React.ReactElement, now: string, profile = ME) =>
  render(
    <AppStateProvider catalog={NATIONWIDE_CATALOG} profileStore={new MemoryProfileStore(profile)} reportsStore={new MemoryReportsStore()} now={now}>
      <ListingsSourceProvider repo={new MemoryListingRepo()}>{ui}</ListingsSourceProvider>
    </AppStateProvider>,
  );

describe('Real nationwide deals', () => {
  it('every deal names a real company, links its official page, and says when it was checked', () => {
    for (const o of NATIONWIDE_CATALOG.offers) {
      expect(brandIn(NATIONWIDE_CATALOG, o.brandId)).toBeTruthy();
      expect(o.sourceUrl).toMatch(/^https:\/\/(www\.)?(kohls|rossstores|michaels|dennys|amctheatres|amtrak|nps|choicehotels)\.(com|gov)\//);
      expect(o.sourceCheckedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(o.nationwide).toBe(true);
      expect(o.minAge).toBeGreaterThanOrEqual(50);
      expect(o.schedule.days.length).toBeGreaterThan(0);
      expect(o.claimSteps.length).toBeGreaterThan(0);
      expect(o.savings + o.howToClaim).not.toMatch(/sample|example\.com/i);
    }
  });

  it('day-specific deals show only on their day', async () => {
    await show(<TodayScreen />, TUESDAY);
    expect(await screen.findByText(/Ross Dress for Less/)).toBeTruthy();
    expect(screen.queryByText(/Kohl's/)).toBeNull();
  });

  it("on Wednesday it's Kohl's turn", async () => {
    await show(<TodayScreen />, WEDNESDAY);
    expect(await screen.findByText(/Kohl's/)).toBeTruthy();
    expect(screen.queryByText(/Ross Dress for Less/)).toBeNull();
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

  it("a deal that can differ by location says to ask before you pay, and links the company's page", async () => {
    await show(<DealDetailScreen offerId="dennys-55-menu" storeId="online" />, TUESDAY);
    expect(await screen.findByText('Can differ by location. Ask before you pay.')).toBeTruthy();
    expect(screen.getByText('“Do you have the 55+ menu here?”')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'See the company’s page' })).toBeTruthy();
    expect(screen.queryByText(/online or by phone/)).toBeNull();
  });

  it('a travel deal offers booking', async () => {
    await show(<DealDetailScreen offerId="amtrak-65" storeId="online" />, TUESDAY);
    expect(await screen.findByRole('button', { name: 'View booking options' })).toBeTruthy();
  });
});
