import type { AgeBracket, Membership, Report } from '../domain/types';

/** What the shopper told us about themselves. Kept on their phone only. */
/** Saved on the phone. `nearMe` is only the choice to use the phone's location; the position itself is never saved. */
/** How deals are shown: a short list, large cards, or a map. */
export type DealView = 'list' | 'cards' | 'map';
export type Profile = { zip: string | null; bracket: AgeBracket | null; held: Membership[]; miles?: number; nearMe?: boolean; dealView?: DealView };
export const BLANK_PROFILE: Profile = { zip: null, bracket: null, held: [] };

export interface ProfileStore {
  load(): Promise<Profile>;
  save(p: Profile): Promise<void>;
}

export type NewReport = Omit<Report, 'userId' | 'at' | 'trusted'>;

/** Shared "It worked / It didn't work" reports. The shopper's own reports come back with userId 'me'. */
export interface ReportsStore {
  load(): Promise<Report[]>;
  /** Saves a report; returns an id that remove() accepts (for Undo). */
  add(r: NewReport): Promise<string>;
  remove(id: string): Promise<void>;
}

export class MemoryProfileStore implements ProfileStore {
  constructor(private p: Profile = BLANK_PROFILE) {}
  async load() { return this.p; }
  async save(p: Profile) { this.p = p; }
  current() { return this.p; }
}

export class MemoryReportsStore implements ReportsStore {
  private rows: (Report & { id: string })[];
  private seq = 0;
  constructor(seed: Report[] = [], private now: () => string = () => new Date().toISOString()) {
    this.rows = seed.map((r, i) => ({ ...r, id: `seed-${i}` }));
  }
  async load(): Promise<Report[]> { return this.rows.map((r) => ({ ...r })); }
  async add(r: NewReport) {
    const id = `r-${++this.seq}`;
    this.rows.push({ ...r, id, userId: 'me', at: this.now(), trusted: false });
    return id;
  }
  async remove(id: string) { this.rows = this.rows.filter((r) => r.id !== id); }
}

const KEY = 'waypoint.profile.v1';

/** Saved with the phone's local storage (expo-sqlite's localStorage, installed by src/lib/supabase). */
export class DeviceProfileStore implements ProfileStore {
  async load(): Promise<Profile> {
    try {
      const raw = globalThis.localStorage?.getItem(KEY);
      if (!raw) return BLANK_PROFILE;
      const p = JSON.parse(raw) as Partial<Profile>;
      return {
        zip: p.zip ?? null, bracket: p.bracket ?? null, held: Array.isArray(p.held) ? p.held : [],
        ...([5, 10, 25].includes(p.miles as number) ? { miles: p.miles } : {}),
        ...(p.nearMe === true ? { nearMe: true } : {}),
      };
    } catch {
      return BLANK_PROFILE;
    }
  }
  async save(p: Profile) {
    try { globalThis.localStorage?.setItem(KEY, JSON.stringify(p)); } catch { /* not saved; the app still works this session */ }
  }
}
