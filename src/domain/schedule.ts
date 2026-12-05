import type { Offer, Store } from './types';

// The store's own time zone decides which day it is there. States split across zones use the zone most stores are in.
const TZ_BY_STATE: Record<string, string> = {
  AK: 'America/Anchorage', HI: 'Pacific/Honolulu', AZ: 'America/Phoenix',
  CA: 'America/Los_Angeles', NV: 'America/Los_Angeles', OR: 'America/Los_Angeles', WA: 'America/Los_Angeles',
  ID: 'America/Boise', MT: 'America/Denver', WY: 'America/Denver', UT: 'America/Denver', CO: 'America/Denver', NM: 'America/Denver',
  ND: 'America/Chicago', SD: 'America/Chicago', NE: 'America/Chicago', KS: 'America/Chicago', OK: 'America/Chicago', TX: 'America/Chicago',
  MN: 'America/Chicago', IA: 'America/Chicago', MO: 'America/Chicago', AR: 'America/Chicago', LA: 'America/Chicago', WI: 'America/Chicago',
  IL: 'America/Chicago', MS: 'America/Chicago', AL: 'America/Chicago', TN: 'America/Chicago',
};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function localParts(nowIso: string, state: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ_BY_STATE[state] ?? 'America/New_York',
    weekday: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(nowIso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { day: DAYS.indexOf(get('weekday')), date: Number(get('day')), minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** Usable today: today is a scheduled day and today's window has not already ended. */
export function isUsableToday(offer: Offer, nowIso: string, state: string): boolean {
  const { day, date, minutes } = localParts(nowIso, state);
  if (!offer.schedule.days.includes(day)) return false;
  if (offer.schedule.firstOfMonth && date > 7) return false;
  return offer.schedule.endMin === undefined || minutes < offer.schedule.endMin;
}

export function offerAppliesAtStore(offer: Offer, store: Store): boolean {
  if (offer.brandId !== store.brandId) return false;
  if (offer.participation === 'named') return (offer.namedStoreIds ?? []).includes(store.id);
  return true;
}
