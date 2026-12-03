import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SampleAppStateProvider as AppStateProvider } from '../testing/SampleAppState';
import { SearchScreen } from '../screens/SearchScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));

const renderSearch = () =>
  render(
    <AppStateProvider>
      <SearchScreen />
    </AppStateProvider>,
  );

describe('Search', () => {
  it('shows a hint, not every deal, when empty', async () => {
    await renderSearch();
    expect(screen.getByText(/Search by business, deal, kind of place or town/)).toBeTruthy();
    expect(screen.queryAllByTestId(/^card-/)).toHaveLength(0);
  });

  it('finds the disputed cinema with the warning and routes to it', async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'cinema');
    const card = screen.getByTestId('card-o-cinema-matinee-s-cinema-bethesda');
    expect(within(card).getByText('Recent problems at this store')).toBeTruthy();
    await fireEvent.press(card);
    expect(mockPush).toHaveBeenCalledWith('/deal/o-cinema-matinee/s-cinema-bethesda');
  });

  it('says so when nothing matches', async () => {
    await renderSearch();
    await fireEvent.changeText(screen.getByLabelText('Search deals'), 'zzz');
    expect(screen.getByText('No deals match "zzz" within 10 miles near 20854.')).toBeTruthy();
  });
});
