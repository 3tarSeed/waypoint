import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SampleAppStateProvider as AppStateProvider } from '../testing/SampleAppState';
import { DealDetailScreen } from '../screens/DealDetailScreen';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }) }));

const open = (offerId: string, storeId: string) =>
  render(
    <AppStateProvider>
      <DealDetailScreen offerId={offerId} storeId={storeId} />
    </AppStateProvider>,
  );
const order = (...texts: string[]) => {
  const json = JSON.stringify(screen.toJSON());
  return texts.map((t) => json.indexOf(t));
};

describe('Deal detail', () => {
  it.each([
    ['o-diner-lunch', 's-diner-rockville', '10% off lunch', 'Sample Diner', 'Rockville'],
    ['o-hillside-tuesday', 's-hillside-potomac', '15% off groceries', 'Hillside Market', 'Potomac'],
    ['o-cinema-matinee', 's-cinema-bethesda', '$3 off movie tickets', 'Main Street Cinema', 'Bethesda'],
    ['o-rail-fares', 'online', '10% off train fares', 'Coastline Rail', 'Nationwide'],
  ])('%s at %s shows its own offer, business and place', async (offerId, storeId, savings, brand, place) => {
    await open(offerId, storeId);
    expect(screen.getByText(savings)).toBeTruthy();
    expect(screen.getByText(brand)).toBeTruthy();
    expect(screen.getAllByText(new RegExp(place)).length).toBeGreaterThan(0);
  });

  it('confirmed: qualifies, evidence in words', async () => {
    await open('o-diner-lunch', 's-diner-rockville');
    expect(screen.getByText(/^You qualify · Ages \d+\+/)).toBeTruthy();
    expect(screen.getByText('Reported working at this location')).toBeTruthy();
    expect(screen.getByText('3 people said it worked here this month.')).toBeTruthy();
  });

  it('not confirmed here: ask before you pay, what to ask comes before the steps, call is secondary', async () => {
    await open('o-hillside-tuesday', 's-hillside-potomac');
    const words = 'Does this location offer 15% off groceries on Tuesdays for shoppers 62 and older?';
    expect(screen.queryByText('Call this store first')).toBeNull();
    expect(screen.getByText('Not confirmed at this store yet. Ask before you pay.')).toBeTruthy();
    const [ask, said, steps, call] = order('Ask before you pay', words, 'How to get it', 'Call (301) 555-0102');
    expect(ask).toBeGreaterThan(-1);
    expect(ask).toBeLessThan(steps);
    expect(said).toBeLessThan(steps);
    expect(call).toBeGreaterThan(steps);
    expect(screen.getByRole('button', { name: 'Call (301) 555-0102' })).toBeTruthy();
  });

  it('disputed: warning first, then ask before you pay', async () => {
    await open('o-cinema-matinee', 's-cinema-bethesda');
    expect(screen.getByText("2 people said this store didn't honor it between Nov 22 and Nov 28.")).toBeTruthy();
    const [warn, ask, steps] = order('Recent problems at this store', 'Ask before you pay', 'How to get it');
    expect(warn).toBeGreaterThan(-1);
    expect(warn).toBeLessThan(ask);
    expect(ask).toBeLessThan(steps);
    expect(screen.queryByText('Call this store first')).toBeNull();
  });

  it('confirmed: call is still available as a secondary action with the number shown', async () => {
    await open('o-diner-lunch', 's-diner-rockville');
    expect(screen.getByRole('button', { name: 'Call (301) 555-0101' })).toBeTruthy();
  });

  it('nationwide: booking action, no store actions or local evidence', async () => {
    await open('o-rail-fares', 'online');
    expect(screen.getByRole('button', { name: 'View booking options' })).toBeTruthy();
    expect(screen.queryByText(/^Call/)).toBeNull();
    expect(screen.queryByText('Directions')).toBeNull();
    expect(screen.queryByText(/Reported working/)).toBeNull();
    expect(screen.getByText(/Listed by the company/)).toBeTruthy();
  });

  it("didn't work: reason required, then confirmation with undo", async () => {
    await open('o-diner-lunch', 's-diner-rockville');
    await fireEvent.press(screen.getByRole('button', { name: "It didn't work" }));
    expect(screen.getByRole('button', { name: 'Send report' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: "They said there's no discount" }));
    expect(screen.getByRole('button', { name: 'Send report' })).toBeEnabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getByText('Thanks for letting us know.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByText('Thanks for letting us know.')).toBeNull();
    expect(screen.getByText('3 people said it worked here this month.')).toBeTruthy();
  });

  it('it worked: count goes up, undo puts it back', async () => {
    await open('o-diner-lunch', 's-diner-rockville');
    await fireEvent.press(screen.getByRole('button', { name: 'It worked' }));
    expect(screen.getByText('Thanks. This helps others nearby.')).toBeTruthy();
    expect(screen.getByText('4 people said it worked here this month.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText('3 people said it worked here this month.')).toBeTruthy();
  });

  it('unknown ids show a friendly message', async () => {
    await open('o-nope', 's-nope');
    expect(screen.getByText('This deal is no longer available')).toBeTruthy();
  });

  it('an offer at a store it does not apply to is not shown', async () => {
    await open('o-pharmacy-aarp', 's-pharmacy-rockville');
    expect(screen.getByText('This deal is no longer available')).toBeTruthy();
  });
});
