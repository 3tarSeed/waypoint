import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { useAppState } from '../AppState';
import { SampleAppStateProvider } from '../../testing/SampleAppState';
import { MemoryReportsStore } from '../stores';
import { NOW, seedReports } from '../../data/sample';

const HILL = { offerId: 'o-hillside-tuesday', storeId: 's-hillside-potomac' };

function setup() {
  const store = new MemoryReportsStore(seedReports, () => NOW);
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    <SampleAppStateProvider reportsStore={store}>{children}</SampleAppStateProvider>;
  return { store, wrapper };
}
const mine = (rs: { userId: string; offerId: string }[]) => rs.filter((r) => r.userId === 'me' && r.offerId === HILL.offerId);

describe('refreshing reports', () => {
  it("picks up another shopper's report made after launch", async () => {
    const { store, wrapper } = setup();
    const { result } = await renderHook(() => useAppState(), { wrapper });
    const before = result.current.reports.length;
    (store as unknown as { rows: object[] }).rows.push({ ...HILL, id: 'other-1', userId: 'u-other', outcome: 'didnt', reason: 'store_closed', at: NOW, trusted: false });
    await act(async () => { await result.current.refreshReports(); });
    expect(result.current.reports.length).toBe(before + 1);
    expect(result.current.reports.some((r) => r.userId === 'u-other')).toBe(true);
  });

  it('shows my own report once after a refresh, and Undo still removes it', async () => {
    const { wrapper } = setup();
    const { result } = await renderHook(() => useAppState(), { wrapper });
    let key = '';
    await act(async () => { key = result.current.addReport({ ...HILL, outcome: 'worked' }); });
    await act(async () => { await result.current.refreshReports(); });
    expect(mine(result.current.reports)).toHaveLength(1);
    await act(async () => { result.current.undoReport(key); });
    await act(async () => { await result.current.refreshReports(); });
    expect(mine(result.current.reports)).toHaveLength(0);
  });
});
