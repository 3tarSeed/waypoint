import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { NATIONWIDE_CATALOG } from '../data/nationwide';
import { AGING_AGENCIES, ELDERCARE_LOCATOR } from '../data/agingAgencies';
import { stateForZip, STATE_NAMES } from '../domain/zipState';
import { HelpScreen } from '../screens/HelpScreen';
import type { BenefitsSource, StateBenefit } from '../state/benefits';
import { AppStateProvider } from '../state/AppState';
import { MemoryProfileStore, MemoryReportsStore, type Profile } from '../state/stores';
import type { NearbySource } from '../state/nearby';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

const NOW = '2026-12-08T12:00:00-05:00';
const ME: Profile = { zip: '20854', bracket: '65+', held: [] };
const noStores: NearbySource = { load: async () => ({ centre: { lat: 39, lng: -77 }, zip: '20854', stores: [] }) };

const benefit = (over: Partial<StateBenefit>): StateBenefit => ({
  id: 'md--x', state: 'MD', jurisdiction: null, category: 'Property tax', type: 'credit', program: 'Example credit',
  minAge: 65, housing: 'owner_primary', benefit: 'Lowers the county tax bill', restrictions: 'Apply with the county.',
  sourceUrl: 'https://dat.maryland.gov/', checkedOn: '2026-12-05', ...over,
});

class FakeBenefits implements BenefitsSource {
  asked: string[] = [];
  constructor(private rows: Record<string, StateBenefit[]> = {}, private fail = false) {}
  async forState(state: string) {
    this.asked.push(state);
    if (this.fail) throw new Error('offline');
    return this.rows[state] ?? [];
  }
}

const show = (benefits: BenefitsSource = new FakeBenefits(), profile: Profile = ME) =>
  render(
    <AppStateProvider catalog={NATIONWIDE_CATALOG} profileStore={new MemoryProfileStore(profile)} reportsStore={new MemoryReportsStore()} nearby={noStores} now={NOW}>
      <HelpScreen benefits={benefits} />
    </AppStateProvider>,
  );

describe('ZIP code to state', () => {
  it('knows the state for ZIP codes across the country', () => {
    expect(stateForZip('20854')).toBe('MD');
    expect(stateForZip('20001')).toBe('DC');
    expect(stateForZip('22201')).toBe('VA');
    expect(stateForZip('97201')).toBe('OR');
    expect(stateForZip('85004')).toBe('AZ');
    expect(stateForZip('99501')).toBe('AK');
    expect(stateForZip('96813')).toBe('HI');
    expect(stateForZip('10001')).toBe('NY');
    expect(stateForZip('73301')).toBe('TX');
    expect(stateForZip('02903')).toBe('RI');
  });
  it('returns nothing for military mail and unknown codes', () => {
    expect(stateForZip('09001')).toBeNull();
    expect(stateForZip('abc')).toBeNull();
    expect(stateForZip('')).toBeNull();
  });
  it('every state and DC has an aging office with an official website', () => {
    const states = Object.keys(STATE_NAMES);
    expect(states).toHaveLength(51);
    for (const st of states) expect(AGING_AGENCIES[st]?.url).toMatch(/^https?:\/\//);
  });
});

describe('Help tab: help at home', () => {
  it("shows the shopper's state aging office and the Eldercare Locator, with no local providers yet", async () => {
    await show();
    expect(await screen.findByText('Help in Maryland')).toBeTruthy();
    expect(screen.getByText('No local providers verified yet.')).toBeTruthy();
    expect(screen.getByText('Maryland Department of Aging')).toBeTruthy();
    expect(screen.getByText('Eldercare Locator')).toBeTruthy();
    for (const s of ['Rides', 'In-home help', 'Respite care', 'Meal delivery']) expect(screen.getAllByText(s).length).toBeGreaterThan(0);
  });

  it('calls the Eldercare Locator and opens the state office website', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: `Call ${ELDERCARE_LOCATOR.phoneLabel}` }));
    expect(open).toHaveBeenCalledWith('tel:18006771116');
    await fireEvent.press(screen.getByRole('button', { name: 'Visit Maryland Department of Aging website' }));
    expect(open).toHaveBeenCalledWith(AGING_AGENCIES.MD.url);
    open.mockRestore();
  });

  it('says plainly that the app only points to providers', async () => {
    await show();
    expect(await screen.findByText(/^Waypoint only points you to providers\. It doesn’t book rides, take payments or send caregivers/)).toBeTruthy();
  });

  it('without a ZIP code it asks for one, or a state', async () => {
    await show(new FakeBenefits(), { ...ME, zip: null });
    expect(await screen.findByText(/Enter your ZIP code on the Today tab, or choose your state/)).toBeTruthy();
  });

  it('can switch to another state', async () => {
    const src = new FakeBenefits();
    await show(src);
    await screen.findByText('Help in Maryland');
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a different state' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Virginia' }));
    expect(await screen.findByText('Help in Virginia')).toBeTruthy();
    expect(screen.getByText(AGING_AGENCIES.VA.name)).toBeTruthy();
    expect(src.asked).toContain('VA');
  });
});

describe('Help tab: state benefits', () => {
  it('shows reviewed benefits for the state, with who it is for and the agency link', async () => {
    const src = new FakeBenefits({ MD: [benefit({ program: 'Homeowners tax credit', minAge: 65 })] });
    await show(src);
    const card = await screen.findByTestId('benefit-md--x');
    expect(within(card).getByText('Homeowners tax credit')).toBeTruthy();
    expect(within(card).getByText(/Ages 65\+/)).toBeTruthy();
    expect(within(card).getByText(/main home/)).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Visit the agency page for Homeowners tax credit' })).toBeTruthy();
    expect(src.asked).toEqual(['MD']);
  });

  it('warns that a deferral must be paid back', async () => {
    await show(new FakeBenefits({ MD: [benefit({ type: 'deferral' })] }));
    expect(await screen.findByText(/must be paid back later/)).toBeTruthy();
  });

  it('never says the shopper qualifies', async () => {
    await show(new FakeBenefits({ MD: [benefit({})] }));
    await screen.findByTestId('benefit-md--x');
    expect(screen.getByText(/This list doesn’t decide who qualifies/)).toBeTruthy();
    expect(screen.queryByText(/you qualify/i)).toBeNull();
  });

  it('with nothing reviewed yet, it says so and points to the state office', async () => {
    await show(new FakeBenefits());
    expect(await screen.findByText('We’re still checking state benefits for Maryland.')).toBeTruthy();
  });

  it('when benefits cannot load, it says so and can try again', async () => {
    const src = new FakeBenefits({}, true);
    await show(src);
    expect(await screen.findByText('Couldn’t load state benefits.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(src.asked.length).toBe(2);
  });
});
