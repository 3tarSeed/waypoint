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
  if (offer.minAge > low) return { kind: 'check', label: `Check eligibility: ${offer.minAge}+` };
  const missing = offer.memberships.filter((m) => !held.includes(m));
  if (missing.length) return { kind: 'check', label: `Check eligibility: needs ${missing.join(' and ')}` };
  return { kind: 'qualifies', label: 'You qualify' };
}
