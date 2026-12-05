import type { AgeBracket, Membership, Offer } from './types';

export type Eligibility = { kind: 'qualifies' | 'check' | 'excluded'; label: string };

const RANGES: Record<AgeBracket, [number, number]> = {
  '50-54': [50, 54],
  '55-59': [55, 59],
  '60-64': [60, 64],
  '65+': [65, Infinity],
};

export function eligibility(offer: Offer, bracket: AgeBracket, held: Membership[]): Eligibility {
  const [low, high] = RANGES[bracket];
  if (offer.minAge > high) return { kind: 'excluded', label: `Ages ${offer.minAge}+` };
  if (offer.minAge > 0 && offer.minAge > low) return { kind: 'check', label: `Check eligibility: ${offer.minAge}+` };
  if (offer.ageUnknown && !offer.memberships.length) return { kind: 'check', label: 'Check eligibility: ask about the age' };
  const missing = offer.memberships.filter((m) => !held.includes(m));
  if (missing.length) return { kind: 'check', label: `Check eligibility: needs ${missing.join(' and ')}` };
  return { kind: 'qualifies', label: 'You qualify' };
}

/** Who an offer is for, in plain words: "Ages 60+", "Ages 50+ · AARP members", or "AAA members" when there's no age limit. */
export function whoFor(offer: Offer): string {
  const parts = [];
  if (offer.ageUnknown) parts.push('Age varies: ask');
  if (offer.minAge > 0) parts.push(`Ages ${offer.minAge}+`);
  if (offer.memberships.length) parts.push(`${offer.memberships.join(' and ')} members`);
  return parts.join(' · ') || 'Everyone';
}
