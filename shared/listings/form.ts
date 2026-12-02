import type { BusinessListing, ListingInput, ListingKind } from './types';

/** Wording shared by the business portal and the app's business mode, so both ask the same questions the same way. */

export const EMPTY_INPUT: ListingInput = {
  name: '', phone: '', street: '', city: '', state: '', zip: '', kind: 'storefront', category: '', product: '', savings: '',
  minAge: 60, when: '', howToClaim: '', servedZips: [], photos: [],
};

export const KINDS: { value: ListingKind; label: string }[] = [
  { value: 'storefront', label: 'Customers come to us' },
  { value: 'service_area', label: 'We come to you' },
  { value: 'both', label: 'Both — customers come to us and we go to them' },
  { value: 'online', label: 'Online — customers order from our website or by phone' },
];

export type TextField = Exclude<keyof ListingInput, 'kind' | 'servedZips'>;

/** Every text field is required; each shows an example under its label. */
export const FIELDS: { key: TextField; label: string; hint: string; keyboard?: 'phone' | 'number' | 'email' }[] = [
  { key: 'name', label: 'Business name', hint: 'For example "Potomac Village Bakery".' },
  { key: 'phone', label: 'Phone', hint: 'For example "(301) 555-1234". Shoppers may call this number.', keyboard: 'phone' },
  { key: 'street', label: 'Street address', hint: 'For example "10120 River Rd". A real street address, not a P.O. box. Shoppers don\'t see it if you come to them or sell online.' },
  { key: 'city', label: 'City', hint: 'For example "Potomac".' },
  { key: 'state', label: 'State', hint: 'For example "MD".' },
  { key: 'zip', label: 'ZIP code', hint: 'For example "20854".', keyboard: 'number' },
  { key: 'category', label: 'Category', hint: 'For example "Restaurant", "Home repair" or "Pharmacy".' },
  { key: 'product', label: 'Product or service', hint: 'For example "Bread, pastries and coffee" or "Gutter cleaning".' },
  { key: 'savings', label: 'Senior discount', hint: 'For example "10% off lunch" or "$15 off any service call".' },
  { key: 'minAge', label: 'Minimum age', hint: 'For example "60". The youngest age that gets the discount, from 50 to 100.', keyboard: 'number' },
  { key: 'when', label: 'Days and times the discount applies', hint: 'For example "Every day" or "Tuesdays, 11 am–2 pm". Shoppers see this on your deal.' },
  { key: 'howToClaim', label: 'How to claim it', hint: 'For example "Show your ID at the register" or "Mention Waypoint when you book".' },
];

export const ZIPS_FIELD = {
  label: 'ZIP codes you serve',
  hint: 'For example "20850, 20852, 20854". Separate with commas or spaces. Up to 50.',
};

export const REQUIRED_NOTE = 'Fields marked * are required.';
export const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

/** What a business sees about its listing's state. */
export function statusLine(l: BusinessListing): string {
  if (l.status === 'live') return 'Live';
  if (l.status === 'paused') return 'Paused';
  if (l.status === 'draft') return 'Draft';
  return `Not live: ${l.checks.find((c) => !c.ok)?.message ?? 'a check did not pass.'}`;
}

/** Where the listing applies, in the business's own terms. */
export function whereLine(l: BusinessListing): string {
  if (l.kind === 'online') return 'Online, shown everywhere';
  if (l.kind === 'storefront') return `At ${l.street}, ${l.city}`;
  return `Serves ${l.servedZips.join(', ')}`;
}
