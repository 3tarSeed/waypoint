import { mapResearchOffers, type ResearchRow } from '../data/researchOffers';
import { NATIONWIDE_CATALOG } from '../data/nationwide';

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { TodayScreen } from '../screens/TodayScreen';
import { AppStateProvider } from '../state/AppState';
import { ListingsSourceProvider } from '../state/ListingsSource';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { MemoryProfileStore, MemoryReportsStore } from '../state/stores';
import { withResearch } from '../state/researchOffers';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

const row = (over: Partial<ResearchRow>): ResearchRow => ({
  offer_id: 'x--age-offer', merchant: 'Example', merchant_type: 'merchant', category: 'Dining', offer_type: 'senior_rate_or_discount',
  eligibility_rule: 'age', min_age: 60, membership_or_rewards: null, participation: 'participating', scope: 'US', state_codes: null,
  city: null, benefit: '10% off eligible orders', schedule: null, restrictions: 'Participating restaurants only.', program_group: null,
  verification_status: 'merchant_verified', location_confirmation: 'call_to_confirm', source_url: 'https://example.com/deal',
  secondary_source_url: null, source_checked_on: '2026-12-05', ...over,
});

describe('Research offers on the Today tab', () => {
  const research = mapResearchOffers([
    row({ offer_id: 'maryland-zoo--age-offer--md-baltimore', merchant: 'Maryland Zoo', merchant_type: 'cultural_venue', category: 'Attractions', scope: 'local', state_codes: 'MD', city: 'Baltimore', participation: 'single_venue', benefit: 'Reduced senior admission', min_age: 65 }),
    row({ offer_id: 'zoo-miami--age-offer--fl-miami', merchant: 'Zoo Miami', category: 'Attractions', scope: 'local', state_codes: 'FL', city: 'Miami', participation: 'single_venue', min_age: 65 }),
    row({ offer_id: 't-mobile--age-offer', merchant: 'T-Mobile', category: 'Wireless', min_age: 55, benefit: '55+ plan rates' }),
  ]);
  const catalog = withResearch(NATIONWIDE_CATALOG, research);
  const nearby = { load: async () => ({ centre: { lat: 39.03, lng: -77.21 }, zip: '20854', stores: [] }) };
  const show = () => render(
    <AppStateProvider catalog={catalog} profileStore={new MemoryProfileStore({ zip: '20854', bracket: '65+', held: [], dealView: 'cards' })} reportsStore={new MemoryReportsStore()} nearby={nearby} now="2026-12-08T12:00:00-05:00">
      <ListingsSourceProvider repo={new MemoryListingRepo()}><TodayScreen /></ListingsSourceProvider>
    </AppStateProvider>,
  );

  it('Things to do shows the museums and zoos in your state, with their city', async () => {
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Things to do' }));
    expect(await screen.findByTestId('card-maryland-zoo--age-offer--md-baltimore-online')).toBeTruthy();
    expect(screen.getByText(/Maryland Zoo · Baltimore, MD/)).toBeTruthy();
    expect(screen.queryByTestId('card-zoo-miami--age-offer--fl-miami-online')).toBeNull();
  });

  it('Phone & more shows phone plans', async () => {
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Phone & more' }));
    expect(await screen.findByTestId('card-t-mobile--age-offer-online')).toBeTruthy();
  });

  it('AMAC can be turned on like AARP and AAA', async () => {
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Change your details' }));
    expect(screen.getByRole('switch', { name: 'AMAC member' })).toBeTruthy();
  });
});

