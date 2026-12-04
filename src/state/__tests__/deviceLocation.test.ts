import * as Location from 'expo-location';
import { DeviceLocation } from '../location';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3, High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
const L = Location as jest.Mocked<typeof Location>;
const at = (lat: number, lng: number) => ({ coords: { latitude: lat, longitude: lng } }) as never;

beforeEach(() => {
  jest.useFakeTimers();
  L.getForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
  L.hasServicesEnabledAsync.mockResolvedValue(true);
});
afterEach(() => jest.useRealTimers());

describe('Reading the phone position on a slow real phone (indoors, Wi-Fi only)', () => {
  it('waits longer than 15 seconds for a fresh reading', async () => {
    L.getLastKnownPositionAsync.mockResolvedValue(null);
    L.getCurrentPositionAsync.mockImplementation(() => new Promise((r) => setTimeout(() => r(at(39.03, -77.21)), 25_000)));
    const p = new DeviceLocation().current({ ask: false });
    await jest.advanceTimersByTimeAsync(26_000);
    await expect(p).resolves.toEqual({ ok: true, lat: 39.03, lng: -77.21 });
  });

  it('with no fresh reading, uses the last known position from today rather than giving up', async () => {
    L.getLastKnownPositionAsync.mockImplementation(async (o?: { maxAge?: number }) => ((o?.maxAge ?? Infinity) > 60 * 60_000 ? at(39.034, -77.212) : null));
    L.getCurrentPositionAsync.mockImplementation(() => new Promise(() => {}));
    const p = new DeviceLocation().current({ ask: false });
    await jest.advanceTimersByTimeAsync(60_000);
    await expect(p).resolves.toEqual({ ok: true, lat: 39.03, lng: -77.21 });
  });

  it('with nothing at all, says the location could not be found', async () => {
    L.getLastKnownPositionAsync.mockResolvedValue(null);
    L.getCurrentPositionAsync.mockImplementation(() => new Promise(() => {}));
    const p = new DeviceLocation().current({ ask: false });
    await jest.advanceTimersByTimeAsync(60_000);
    await expect(p).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });
});
