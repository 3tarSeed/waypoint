import type { Report, StoreStatus } from './types';

const DAY = 864e5;
const DISPUTE_WINDOW = 14 * DAY;
const WORKED_WINDOW = 30 * DAY;
const CLOSED_WINDOW = 60 * DAY;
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
 * Replays the FULL report history in time order (never the latest-only view), so a dispute,
 * once opened, is remembered even if the people who opened it later change their reports.
 * - Opening: ≥2 distinct users whose report at that moment is "didn't work", made within
 *   14 days and after the last restore.
 * - Restoring: after the dispute opened, ≥2 OTHER users (not the ones who opened it), or 1
 *   trusted other user, whose report at that moment is "worked".
 */
export function activeDispute(history: Report[], now: number): Dispute | null {
  const events = history.filter((r) => t(r.at) <= now).sort((a, b) => t(a.at) - t(b.at));
  const current = new Map<string, Report>();
  let restoredAt = -Infinity;
  let dispute: Dispute | null = null;
  for (const e of events) {
    current.set(e.userId, e);
    const latest = [...current.values()];
    if (e.outcome === 'didnt') {
      const window = latest.filter(
        (x) => x.outcome === 'didnt' && t(x.at) > restoredAt && t(x.at) <= t(e.at) && t(e.at) - t(x.at) <= DISPUTE_WINDOW,
      );
      if (window.length >= 2) {
        if (dispute) {
          window.forEach((x) => dispute!.users.add(x.userId));
          dispute.to = t(e.at);
        } else {
          dispute = { at: t(e.at), users: new Set(window.map((x) => x.userId)), from: Math.min(...window.map((x) => t(x.at))), to: t(e.at) };
        }
      }
    } else if (dispute) {
      const fresh = latest.filter((x) => x.outcome === 'worked' && t(x.at) > dispute!.at && !dispute!.users.has(x.userId));
      if (fresh.some((x) => x.trusted) || fresh.length >= 2) {
        dispute = null;
        restoredAt = t(e.at);
      }
    }
  }
  return dispute;
}

export function storeStatus(offerId: string, storeId: string, reports: Report[], nowIso: string): StoreStatus {
  const now = t(nowIso);
  const history = reports.filter((r) => r.offerId === offerId && r.storeId === storeId);
  if (activeDispute(history, now)) return 'disputed';
  const recentWorked = latestReports(history).some((r) => r.outcome === 'worked' && t(r.at) <= now && now - t(r.at) <= WORKED_WINDOW);
  return recentWorked ? 'reported_working' : 'call_to_confirm';
}

/** The dispute in force at this store, for display. */
export function disputeFor(offerId: string, storeId: string, reports: Report[], nowIso: string): Dispute | null {
  return activeDispute(reports.filter((r) => r.offerId === offerId && r.storeId === storeId), t(nowIso));
}

/** Count of distinct users who said it worked at this store in the last 30 days. */
export function workedCount(offerId: string, storeId: string, reports: Report[], nowIso: string): number {
  const now = t(nowIso);
  return latestReports(reports.filter((r) => r.offerId === offerId && r.storeId === storeId)).filter(
    (r) => r.outcome === 'worked' && t(r.at) <= now && now - t(r.at) <= WORKED_WINDOW,
  ).length;
}

/**
 * A store is treated as closed when at least two different people's latest report there (about any deal) says
 * "store closed" within 60 days, and nobody has said a deal worked there since. One report is never enough.
 */
export function storeReportedClosed(storeId: string, reports: Report[], nowIso: string): boolean {
  const now = t(nowIso);
  const latestByUser = new Map<string, Report>();
  for (const r of reports) {
    if (r.storeId !== storeId || t(r.at) > now) continue;
    const prev = latestByUser.get(r.userId);
    if (!prev || t(r.at) >= t(prev.at)) latestByUser.set(r.userId, r);
  }
  const latest = [...latestByUser.values()];
  const closers = latest.filter((r) => r.outcome === 'didnt' && r.reason === 'store_closed' && now - t(r.at) <= CLOSED_WINDOW);
  if (closers.length < 2) return false;
  const lastClosed = Math.max(...closers.map((r) => t(r.at)));
  return !latest.some((r) => r.outcome === 'worked' && t(r.at) > lastClosed);
}
