import * as Location from 'expo-location';

/** A reading of where the phone is, or why there isn't one. */
export type Fix = { ok: true; lat: number; lng: number } | { ok: false; reason: 'denied' | 'unavailable' };

export interface LocationSource {
  /** One reading. `ask` shows the phone's permission prompt if needed; without it, a missing permission is 'denied'. */
  current(opts: { ask: boolean }): Promise<Fix>;
}

/** Two decimal places is about half a mile: close enough for "near me", too rough to pinpoint a home. */
export const roundPoint = (lat: number, lng: number) => ({ lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100 });

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);

/** The phone's own location, while the app is open only (never in the background). */
export class DeviceLocation implements LocationSource {
  async current({ ask }: { ask: boolean }): Promise<Fix> {
    try {
      const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') return { ok: false, reason: 'denied' };
      // About 100 m is plenty; give up after 10 seconds and use the last known reading if there is one.
      // No second Android prompt asking to turn on Google's location accuracy service: one question is enough.
      const pos = (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: false }).catch(() => null), 10_000))
        ?? (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 }));
      if (!pos) return { ok: false, reason: 'unavailable' };
      return { ok: true, ...roundPoint(pos.coords.latitude, pos.coords.longitude) };
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
  }
}

/** For tests and the walkthrough: location is never available unless a test says so. */
export class NoLocation implements LocationSource {
  async current(): Promise<Fix> {
    return { ok: false, reason: 'unavailable' };
  }
}
