import * as Location from 'expo-location';

/** A reading of where the phone is, or why there isn't one. */
export type Fix = { ok: true; lat: number; lng: number } | { ok: false; reason: 'denied' | 'unavailable' | 'off' };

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
      // Location switched off for the whole phone: no app can get a reading, so say so plainly.
      if (!(await Location.hasServicesEnabledAsync().catch(() => true))) return { ok: false, reason: 'off' };
      // A reading from the last half hour answers at once. Otherwise ask in two ways at once and take the first
      // answer: "balanced" (Wi-Fi and cell towers, fast indoors) needs Google's location service on Android, which
      // people may have declined; "high" uses GPS and works without it. No second Android prompt either way.
      const recent = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 }).catch(() => null);
      const reading = (accuracy: Location.Accuracy) =>
        Location.getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: false }).catch(() => new Promise<never>(() => {}));
      // A real phone indoors on Wi-Fi only (no SIM, so no cell towers) can take a while to get a GPS fix: wait up to
      // 30 seconds. If nothing comes, a position the phone knew earlier today beats showing nothing; it's rounded anyway.
      const pos = recent
        ?? (await withTimeout(Promise.race([reading(Location.Accuracy.Balanced), reading(Location.Accuracy.High)]), 30_000))
        ?? (await Location.getLastKnownPositionAsync({ maxAge: 12 * 60 * 60_000 }).catch(() => null));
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
