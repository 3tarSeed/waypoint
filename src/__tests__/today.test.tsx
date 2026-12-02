import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SampleAppStateProvider as AppStateProvider } from '../testing/SampleAppState';
import { TodayScreen } from '../screens/TodayScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));

const renderToday = (now?: string) =>
  render(
    <AppStateProvider now={now}>
      <TodayScreen />
    </AppStateProvider>,
  );

async function changeZip(zip: string) {
  await fireEvent.press(screen.getByRole('button', { name: 'Change ZIP' }));
  await fireEvent.changeText(screen.getByLabelText('ZIP code'), zip);
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
}

beforeEach(() => mockPush.mockClear());

describe('Today', () => {
  it('splits 20854 into the three sections and hides the disputed cinema', async () => {
    await renderToday();
    expect(screen.getByText('Within 10 miles of 20854')).toBeTruthy();
    expect(screen.getByText('Reported working nearby')).toBeTruthy();
    expect(screen.getByText('Not confirmed here yet')).toBeTruthy();
    expect(screen.queryByText(/Call/)).toBeNull();
    expect(screen.getByText('Nationwide offers')).toBeTruthy();
    expect(screen.queryByText(/Main Street Cinema/)).toBeNull();
    const hill = screen.getByTestId('card-o-hillside-tuesday-s-hillside-potomac');
    expect(within(hill).getByText('Ask before you pay.')).toBeTruthy();
    const diner = screen.getByTestId('card-o-diner-lunch-s-diner-rockville');
    expect(within(diner).getByText('Reported working at this location')).toBeTruthy();
  });

  it('routes every card to its own offer and store', async () => {
    await renderToday();
    const cards = screen.getAllByTestId(/^card-/);
    expect(cards.length).toBeGreaterThanOrEqual(3);
    for (const card of cards) {
      const [, offerId, storeId] = card.props.testID.match(/^card-(o-[a-z-]+?)-(s-[a-z-]+|online)$/);
      mockPush.mockClear();
      await fireEvent.press(card);
      expect(mockPush).toHaveBeenCalledWith(`/deal/${offerId}/${storeId}`);
    }
  });

  it('shows the honest empty state for 59001 with offers before Add a deal', async () => {
    await renderToday();
    await changeZip('59001');
    expect(screen.getByText('Within 10 miles of 59001')).toBeTruthy();
    expect(screen.getByText("We haven't confirmed any nearby deals yet.")).toBeTruthy();
    expect(screen.getByText('Nationwide offers')).toBeTruthy();
    const inOrder = screen.getAllByText(/Prairie Pancake House|Add a deal you know about/).map((n) => String(n.props.children));
    expect(inOrder.findIndex((t) => t.includes('Prairie Pancake House'))).toBeLessThan(inOrder.indexOf('Add a deal you know about'));
  });

  it('says plainly when a ZIP code does not exist, and still shows nationwide offers', async () => {
    await renderToday();
    await changeZip('99999');
    expect(await screen.findByText("We couldn't find ZIP code 99999.")).toBeTruthy();
    expect(screen.queryByText("We haven't confirmed any nearby deals yet.")).toBeNull();
    expect(screen.getByText('Nationwide offers')).toBeTruthy();
  });

  it('hides the Tuesday diner on Wednesday', async () => {
    await renderToday('2026-12-02T12:00:00-05:00');
    expect(screen.queryByText('10% off lunch')).toBeNull();
  });

  it('demo profile: 60–64 sees Check eligibility for the 62+ grocery deal', async () => {
    await renderToday();
    await fireEvent.press(screen.getByRole('button', { name: 'Change your details' }));
    await fireEvent.press(screen.getByRole('button', { name: '60–64' }));
    const hill = screen.getByTestId('card-o-hillside-tuesday-s-hillside-potomac');
    expect(within(hill).getByText(/Check eligibility: 62\+/)).toBeTruthy();
  });

  it('demo profile: AARP toggles the membership check', async () => {
    await renderToday();
    const card = () => screen.getByTestId('card-o-pharmacy-aarp-s-pharmacy-potomac');
    expect(within(card()).getByText(/Check eligibility: needs AARP/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Change your details' }));
    await fireEvent.press(screen.getByRole('switch', { name: 'AARP member' }));
    expect(within(card()).queryByText(/Check eligibility/)).toBeNull();
    expect(screen.queryByTestId('card-o-pharmacy-aarp-s-pharmacy-rockville')).toBeNull();
  });

  it('Gas filter shows only gas deals', async () => {
    await renderToday();
    await fireEvent.press(screen.getByRole('button', { name: 'Gas' }));
    expect(screen.getByText('10¢ off per gallon')).toBeTruthy();
    expect(screen.queryByText('10% off lunch')).toBeNull();
  });
});
