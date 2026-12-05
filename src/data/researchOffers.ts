import type { Brand, Category, Membership, Offer } from '../domain/types';
import { STATE_NAMES } from '../domain/zipState';

/**
 * Adam's researched offers (gda_research_seed.merchant_offers, served by published_merchant_offers()) turned into
 * the app's deals. Rules from his research notes: partner-only listings wait for the company's own confirmation,
 * membership offers don't inherit an age, hotel brands under one agreement show once, and "US" means marketed
 * nationally, not that every location takes part (so those say to ask first).
 */
export type ResearchRow = {
  offer_id: string; merchant: string; merchant_type: string; category: string; offer_type: string; eligibility_rule: string;
  min_age: number | null; membership_or_rewards: string | null; participation: string; scope: string; state_codes: string | null;
  city: string | null; benefit: string; schedule: string | null; restrictions: string | null; program_group: string | null;
  verification_status: string; location_confirmation: string; source_url: string; secondary_source_url: string | null;
  source_checked_on: string;
};

/** Deals already checked by hand in nationwide.ts, with store lists: the research copy would show them twice. */
const HAND_CHECKED = new Set([
  'kohl-s--age-offer', 'ross-dress-for-less--age-offer', 'michaels--age-offer', 'denny-s--age-offer', 'amc-theatres--age-offer',
  'amtrak--age-offer', 'choice-hotels--age-offer', 'fred-meyer--age-offer', 'fry-s-food-stores--age-offer',
  'harris-teeter--age-offer', 'new-seasons-market--age-offer', 'walgreens--age-offer',
]);

const GROUP_NAMES: Record<string, string> = {
  'aarp-choice-hotels': 'Choice Hotels brands',
  'aarp-wyndham-hotels-resorts': 'Wyndham hotel brands',
  'aarp-best-western-hotels-resorts': 'Best Western hotel brands',
};

const CATEGORY: Record<string, Category> = {
  Lodging: 'travel', 'Car rental': 'travel', Cruise: 'travel', Rail: 'travel', Bus: 'travel', Airfare: 'travel', Ferry: 'travel', Travel: 'travel',
  Attractions: 'fun', Cinema: 'fun',
  Wireless: 'services', Internet: 'services', 'Online services': 'services', Shipping: 'services', 'Flowers and gifts': 'services',
  'Home services': 'services', Automotive: 'services', 'Vision retail': 'services', Shopping: 'services',
};

const KEYWORDS: Record<string, string[]> = {
  Lodging: ['hotel', 'motel', 'lodging', 'travel'], 'Car rental': ['car rental', 'rental car', 'travel'], Cruise: ['cruise', 'travel'],
  Rail: ['train', 'rail', 'travel'], Bus: ['bus', 'travel'], Airfare: ['airline', 'flight', 'travel'], Ferry: ['ferry', 'boat', 'travel'],
  Travel: ['tour', 'travel', 'vacation'], Attractions: ['museum', 'zoo', 'garden', 'things to do'], Cinema: ['movies', 'movie', 'cinema', 'theater'],
  Dining: ['restaurant', 'food', 'eat'], Grocery: ['grocery', 'groceries', 'supermarket', 'food'], Retail: ['shopping', 'store'],
  Thrift: ['thrift', 'secondhand', 'used'], 'Personal care': ['haircut', 'salon'], Wireless: ['phone', 'cell phone', 'wireless'],
  Internet: ['internet', 'wifi'], 'Vision retail': ['glasses', 'eyewear', 'eye'], Shipping: ['shipping', 'mail'], 'Flowers and gifts': ['flowers', 'gifts'],
  'Home services': ['moving', 'home'], Automotive: ['car', 'auto'], 'Online services': ['online'], Shopping: ['shopping', 'online'],
};

const DAYS: [RegExp, number][] = [[/sunday/i, 0], [/monday/i, 1], [/tuesday/i, 2], [/wednesday/i, 3], [/thursday/i, 4], [/friday/i, 5], [/saturday/i, 6]];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** Days of the week a schedule names; the part after ";" is a local exception, not the rule. */
export function scheduleDays(schedule: string | null): number[] {
  const main = (schedule ?? '').split(';')[0];
  const days = DAYS.filter(([re]) => re.test(main)).map(([, d]) => d);
  return days.length ? days : EVERY_DAY;
}

/** The company's wording, without the word "senior" unless it is the program's own name. */
export function plainSavings(benefit: string): string {
  return benefit
    .replace(/\bresident senior\b/i, 'resident')
    .replace(/\bReduced (AARP\/)?senior\b/i, (_, aarp) => `Lower${aarp ? ' AARP' : ''}`)
    .replace(/^Senior movie tickets$/i, 'Lower-price movie tickets')
    .replace(/^Senior (rate|ferry fare|foot-passenger ferry fare)\b/i, 'Lower $1')
    .replace(/^Senior discount;/i, 'Discount;')
    .replace(/\bfree senior admission\b/i, 'free admission for an older visitor')
    .replace(/\bsenior general admission\b/i, 'general admission at the age-based price')
    .replace(/^Reduced /, 'Lower ');
}

const MEMBERSHIPS: Membership[] = ['AARP', 'AAA', 'AMAC'];

function placeFor(r: ResearchRow, states: string[] | undefined): string | undefined {
  if (!states) return undefined;
  if (r.city && states.length === 1) return `${r.city}, ${states[0]}`;
  const names = states.map((s) => STATE_NAMES[s] ?? s);
  return `${names.join(' and ')} only`;
}

export type MappedResearch = { brands: Brand[]; offers: Offer[]; skipped: { id: string; why: string }[] };

export function mapResearchOffers(rows: ResearchRow[]): MappedResearch {
  const skipped: { id: string; why: string }[] = [];
  const keep: ResearchRow[] = [];
  for (const r of rows) {
    if (r.verification_status !== 'merchant_verified') skipped.push({ id: r.offer_id, why: 'only on a partner list so far' });
    else if (HAND_CHECKED.has(r.offer_id)) skipped.push({ id: r.offer_id, why: 'already in the app' });
    else if (r.scope === 'regional' && !r.state_codes) skipped.push({ id: r.offer_id, why: 'regional, but no states given' });
    else keep.push(r);
  }

  // One deal per shared agreement (hotel brands under one AARP program); everything else stands alone.
  const groups = new Map<string, ResearchRow[]>();
  for (const r of keep) {
    const k = r.program_group ?? r.offer_id;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  const brands: Brand[] = [];
  const offers: Offer[] = [];
  for (const [key, members] of groups) {
    const r = members[0];
    const many = members.length > 1;
    const brandId = `r:${key}`;
    const name = many ? GROUP_NAMES[key] ?? `${r.merchant} and related brands` : r.merchant;
    const states = r.state_codes ? r.state_codes.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) : undefined;
    const membership = MEMBERSHIPS.find((m) => (r.membership_or_rewards ?? '').startsWith(m) && r.eligibility_rule === 'membership');
    const memberships: Membership[] = membership ? [membership] : [];
    const minAge = membership ? 0 : r.min_age ?? 0;
    const ageUnknown = !membership && r.min_age == null;
    const category = CATEGORY[r.category] ?? 'local';
    const venue = r.participation === 'single_venue';
    const differs = r.location_confirmation === 'call_to_confirm';
    const alt = r.membership_or_rewards && !membership ? ` Also: ${r.membership_or_rewards}.` : '';
    const brandList = many ? ` Brands: ${members.map((m) => m.merchant).join(', ')}.` : '';

    const howToClaim = membership
      ? `Show your ${membership} card, or choose the ${membership} rate when you book.`
      : venue ? 'Ask for the age-based price and bring an ID.' : 'Ask for the discount for older customers and have an ID ready.';
    brands.push({
      id: brandId, name,
      keywords: [...(KEYWORDS[r.category] ?? []), ...(many ? members.map((m) => m.merchant) : []), ...(r.city ? [r.city] : [])],
    });
    offers.push({
      id: key, brandId, savings: plainSavings(r.benefit), minAge, memberships, ...(ageUnknown ? { ageUnknown: true } : {}),
      when: r.schedule ? r.schedule.replace(/;.*$/, '') : venue ? 'When you visit' : 'Every day',
      schedule: { days: scheduleDays(r.schedule) },
      limits: `${r.restrictions ?? ''}${alt}${brandList}`.trim(),
      howToClaim,
      claimSteps: [
        ...(differs ? ['Check with the location first: this can differ from place to place.'] : []),
        howToClaim,
        'See the company’s page for the full terms.',
      ],
      participation: venue || r.participation === 'chain_policy' ? 'all' : 'unknown',
      nationwide: true,
      category,
      ...(states ? { states, placeLabel: placeFor(r, states) } : {}),
      sourceUrl: r.source_url,
      sourceCheckedAt: String(r.source_checked_on).slice(0, 10),
      askScript: membership ? `Do you take the ${membership} discount here?` : 'Do you have a discount for customers my age?',
    });
  }
  return { brands, offers, skipped };
}
