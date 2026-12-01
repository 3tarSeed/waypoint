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

/** Latest moment (<= now) at which ≥2 distinct users reported "didn't work" within 14 days. */
function disputedAt(rs: Report[], now: number): { at: number; users: Set<string> } | null {
  const didnt = rs.filter((r) => r.outcome === 'didnt' && t(r.at) <= now).sort((a, b) => t(a.at) - t(b.at));
  let found: { at: number; users: Set<string> } | null = null;
  for (const d of didnt) {
    const users = new Set(didnt.filter((x) => t(x.at) <= t(d.at) && t(d.at) - t(x.at) <= DISPUTE_WINDOW).map((x) => x.userId));
    if (users.size >= 2) found = { at: t(d.at), users };
  }
  return found;
}

export function storeStatus(offerId: string, storeId: string, reports: Report[], nowIso: string): StoreStatus {
  const now = t(nowIso);
  const rs = latestReports(reports.filter((r) => r.offerId === offerId && r.storeId === storeId));
  const dispute = disputedAt(rs, now);
  if (dispute) {
    const fresh = rs.filter((r) => r.outcome === 'worked' && t(r.at) > dispute.at && t(r.at) <= now && !dispute.users.has(r.userId));
    const restored = fresh.some((r) => r.trusted) || new Set(fresh.map((r) => r.userId)).size >= 2;
    return restored ? 'reported_working' : 'disputed';
  }
  const recentWorked = rs.some((r) => r.outcome === 'worked' && t(r.at) <= now && now - t(r.at) <= WORKED_WINDOW);
  return recentWorked ? 'reported_working' : 'call_to_confirm';
}

/** Count of distinct users who said it worked at this store in the last 30 days. */
export function workedCount(offerId: string, storeId: string, reports: Report[], nowIso: string): number {
  const now = t(nowIso);
  return latestReports(reports.filter((r) => r.offerId === offerId && r.storeId === storeId)).filter(
    (r) => r.outcome === 'worked' && t(r.at) <= now && now - t(r.at) <= WORKED_WINDOW,
  ).length;
}

/** Count of distinct users who said it didn't work at this store in the last 14 days. */
export function didntCount(offerId: string, storeId: string, reports: Report[], nowIso: string): number {
  const now = t(nowIso);
  return latestReports(reports.filter((r) => r.offerId === offerId && r.storeId === storeId)).filter(
    (r) => r.outcome === 'didnt' && t(r.at) <= now && now - t(r.at) <= DISPUTE_WINDOW,
  ).length;
}
