import type { Offer, Store } from './types';

const TZ_BY_STATE: Record<string, string> = { MD: 'America/New_York', MT: 'America/Denver' };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function localParts(nowIso: string, state: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ_BY_STATE[state] ?? 'America/New_York',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(nowIso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { day: DAYS.indexOf(get('weekday')), minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** Usable today: today is a scheduled day and today's window has not already ended. */
export function isUsableToday(offer: Offer, nowIso: string, state: string): boolean {
  const { day, minutes } = localParts(nowIso, state);
  if (!offer.schedule.days.includes(day)) return false;
  return offer.schedule.endMin === undefined || minutes < offer.schedule.endMin;
}

export function offerAppliesAtStore(offer: Offer, store: Store): boolean {
  if (offer.brandId !== store.brandId) return false;
  if (offer.participation === 'named') return (offer.namedStoreIds ?? []).includes(store.id);
  return true;
}
