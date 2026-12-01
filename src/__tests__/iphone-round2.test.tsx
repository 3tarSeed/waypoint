import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AppStateProvider } from '../state/AppState';
import { DealDetailScreen } from '../screens/DealDetailScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { TabLabel } from '../components/TabLabel';
import { scaledIcon } from '../layout';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
const wrap = (ui: React.ReactElement) => render(<AppStateProvider>{ui}</AppStateProvider>);

describe('iPhone round 2 fixes', () => {
  it('1: Undo stays until the person leaves the screen', async () => {
    jest.useFakeTimers();
    await wrap(<DealDetailScreen offerId="o-diner-lunch" storeId="s-diner-rockville" />);
    await fireEvent.press(screen.getByRole('button', { name: 'It worked' }));
    await act(async () => { jest.advanceTimersByTime(60000); });
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    jest.useRealTimers();
  });

  it('2: tab labels scale with text size', async () => {
    await render(<TabLabel label="Today" color="#000" />);
    const t = screen.getByText('Today');
    expect(t.props.allowFontScaling).not.toBe(false);
    expect(t.props.maxFontSizeMultiplier ?? 0).toBe(0);
  });

  it('3: icons grow with text size, within limits', () => {
    expect(scaledIcon(20, 1)).toBe(20);
    expect(scaledIcon(20, 2)).toBe(40);
    expect(scaledIcon(20, 3.5)).toBe(60);
    expect(scaledIcon(20, 0.8)).toBe(20);
  });

  it('4: cards stay compact at big text: capped headline, one meta line, "mi"', async () => {
    await wrap(<TodayScreen />);
    const card = screen.getByTestId('card-o-diner-lunch-s-diner-rockville');
    const headline = within(card).getByText('10% off lunch');
    expect(headline.props.maxFontSizeMultiplier).toBeLessThanOrEqual(2);
    expect(within(card).getByText(/Sample Diner · Rockville · \d+\.\d mi$/)).toBeTruthy();
  });

  it('5a: checked date reads like "Nov 28"', async () => {
    await wrap(<DealDetailScreen offerId="o-diner-lunch" storeId="s-diner-rockville" />);
    expect(screen.getByText('Checked Nov 28.')).toBeTruthy();
    expect(screen.queryByText(/2026-11-28/)).toBeNull();
  });

  it('5b: headings cap their growth so a "?" does not wrap alone', async () => {
    await wrap(<DealDetailScreen offerId="o-diner-lunch" storeId="s-diner-rockville" />);
    await fireEvent.press(screen.getByRole('button', { name: "It didn't work" }));
    expect(screen.getByText('What happened?').props.maxFontSizeMultiplier).toBeLessThanOrEqual(2);
  });

  it('5c: the disputed card says Ask before you pay', async () => {
    await wrap(<SearchScreen />);
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'cinema');
    const card = screen.getByTestId('card-o-cinema-matinee-s-cinema-bethesda');
    expect(within(card).getByText('Ask before you pay.')).toBeTruthy();
  });
});

describe('iPhone round 2 re-run', () => {
  it('buttons never grow wider than their row', async () => {
    const { Button } = require('../components/ui');
    await render(<Button label="Call (301) 555-0101" onPress={() => {}} />);
    const btn = screen.getByRole('button', { name: 'Call (301) 555-0101' });
    const style = Object.assign({}, ...[btn.props.style].flat(Infinity as 1).filter(Boolean));
    expect(style.maxWidth).toBe('100%');
  });
});

describe('phone number wrapping', () => {
  it('the number never splits across lines; screen readers still hear it normally', async () => {
    await wrap(<DealDetailScreen offerId="o-diner-lunch" storeId="s-diner-rockville" />);
    expect(screen.getByRole('button', { name: 'Call (301) 555-0101' })).toBeTruthy();
    expect(screen.getByText('Call (301) 555‑0101')).toBeTruthy();
  });
});

describe('button text growth', () => {
  it('button labels grow up to 2x so a phone number fits on screen', async () => {
    const { Button } = require('../components/ui');
    await render(<Button label="Call" onPress={() => {}} />);
    expect(screen.getByText('Call').props.maxFontSizeMultiplier).toBe(2);
  });
});
