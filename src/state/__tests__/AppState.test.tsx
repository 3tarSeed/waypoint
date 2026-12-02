import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { useAppState } from '../AppState';
import { SampleAppStateProvider as AppStateProvider } from '../../testing/SampleAppState';
import { latestReports, storeStatus } from '../../domain/evidence';

const wrapper = ({ children }: { children: React.ReactNode }) => <AppStateProvider>{children}</AppStateProvider>;
const HILL = { offerId: 'o-hillside-tuesday', storeId: 's-hillside-potomac' };

describe('AppState', () => {
  it('has the demo defaults', async () => {
    const { result } = await renderHook(() => useAppState(), { wrapper });
    expect(result.current.zip).toBe('20854');
    expect(result.current.bracket).toBe('65+');
    expect(result.current.held).toEqual([]);
  });

  it('adds a report that changes store status, and undo restores it exactly', async () => {
    const { result } = await renderHook(() => useAppState(), { wrapper });
    const before = result.current.reports;
    let key = '';
    await act(async () => {
      key = result.current.addReport({ ...HILL, outcome: 'worked' });
    });
    expect(storeStatus(HILL.offerId, HILL.storeId, result.current.reports, result.current.now)).toBe('reported_working');
    await act(async () => result.current.undoReport(key));
    expect(result.current.reports).toEqual(before);
    expect(storeStatus(HILL.offerId, HILL.storeId, result.current.reports, result.current.now)).toBe('call_to_confirm');
  });

  it('a second report by me is kept as history but counts once, and undo brings back the state after the first', async () => {
    const { result } = await renderHook(() => useAppState(), { wrapper });
    let k1 = '';
    let k2 = '';
    await act(async () => {
      k1 = result.current.addReport({ ...HILL, outcome: 'didnt', reason: 'no_discount' });
    });
    const afterFirst = result.current.reports;
    await act(async () => {
      k2 = result.current.addReport({ ...HILL, outcome: 'worked' });
    });
    expect(latestReports(result.current.reports.filter((r) => r.userId === 'me'))).toHaveLength(1);
    expect(result.current.reports.filter((r) => r.userId === 'me')).toHaveLength(2);
    await act(async () => result.current.undoReport(k2));
    expect(result.current.reports).toEqual(afterFirst);
    expect(k1).not.toBe(k2);
  });

  it('changes ZIP, bracket and memberships', async () => {
    const { result } = await renderHook(() => useAppState(), { wrapper });
    await act(async () => result.current.setZip('59001'));
    await act(async () => result.current.setBracket('60-64'));
    await act(async () => result.current.toggleMembership('AARP'));
    expect(result.current.zip).toBe('59001');
    expect(result.current.bracket).toBe('60-64');
    expect(result.current.held).toEqual(['AARP']);
    await act(async () => result.current.toggleMembership('AARP'));
    expect(result.current.held).toEqual([]);
  });
});
