import type { Report, StoreStatus } from './types';

const DAY = 864e5;
const DISPUTE_WINDOW = 14 * DAY;
const WORKED_WINDOW = 30 * DAY;
const t = (iso: string) => new Date(iso).getTime();

/** One report per user per offer per store; the latest wins. */
export function latestReports(reports: Report[]): Report[] {
  const byKey = new Map<string, Report>();
  for (const r of reports) {
    const key = `${r.userId}|${r.offerId}|${r.storeId}`;
    const prev = byKey.get(key);
    if (!prev || t(r.at) >= t(prev.at)) byKey.set(key, r);
  }
  return [...byKey.values()];
}

export type Dispute = { at: number; users: Set<string>; from: number; to: number };

/**
 * Walk reports in time order. A dispute starts when ≥2 distinct users report "didn't work"
 * within 14 days, counting only reports after the last restore. It ends (restore) when, after
 * the dispute began, ≥2 other users or 1 trusted other user report "worked".
 * Returns the dispute in force at `now`, or null.
 */
export function activeDispute(rs: Report[], now: number): Dispute | null {
  const events = rs.filter((r) => t(r.at) <= now).sort((a, b) => t(a.at) - t(b.at));
  let restoredAt = -Infinity;
  let dispute: Dispute | null = null;
  for (const e of events) {
    if (e.outcome === 'didnt') {
      const window = events.filter(
        (x) => x.outcome === 'didnt' && t(x.at) > restoredAt && t(x.at) <= t(e.at) && t(e.at) - t(x.at) <= DISPUTE_WINDOW,
      );
      const users = new Set(window.map((x) => x.userId));
      if (users.size >= 2) {
        const times = window.map((x) => t(x.at));
        if (dispute) {
          window.forEach((x) => dispute!.users.add(x.userId));
          dispute.to = t(e.at);
        } else {
          dispute = { at: t(e.at), users, from: Math.min(...times), to: t(e.at) };
        }
      }
    } else if (dispute) {
      const fresh = events.filter(
        (x) => x.outcome === 'worked' && t(x.at) > dispute!.at && t(x.at) <= t(e.at) && !dispute!.users.has(x.userId),
      );
      if (fresh.some((x) => x.trusted) || new Set(fresh.map((x) => x.userId)).size >= 2) {
        dispute = null;
        restoredAt = t(e.at);
      }
    }
  }
  return dispute;
}

export function storeStatus(offerId: string, storeId: string, reports: Report[], nowIso: string): StoreStatus {
  const now = t(nowIso);
  const rs = latestReports(reports.filter((r) => r.offerId === offerId && r.storeId === storeId));
  if (activeDispute(rs, now)) return 'disputed';
  const recentWorked = rs.some((r) => r.outcome === 'worked' && t(r.at) <= now && now - t(r.at) <= WORKED_WINDOW);
  return recentWorked ? 'reported_working' : 'call_to_confirm';
}

/** The dispute in force at this store, for display. */
export function disputeFor(offerId: string, storeId: string, reports: Report[], nowIso: string): Dispute | null {
  return activeDispute(latestReports(reports.filter((r) => r.offerId === offerId && r.storeId === storeId)), t(nowIso));
}

/** Count of distinct users who said it worked at this store in the last 30 days. */
export function workedCount(offerId: string, storeId: string, reports: Report[], nowIso: string): number {
  const now = t(nowIso);
  return latestReports(reports.filter((r) => r.offerId === offerId && r.storeId === storeId)).filter(
    (r) => r.outcome === 'worked' && t(r.at) <= now && now - t(r.at) <= WORKED_WINDOW,
  ).length;
}
