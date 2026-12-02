export type ListingKind = 'storefront' | 'service_area' | 'both' | 'online';

/** Kinds that list the ZIP codes they serve. */
export const servesZips = (k: ListingKind) => k === 'service_area' || k === 'both';
/** Kinds whose street address shoppers never see (they don't receive customers there). */
export const hidesStreet = (k: ListingKind) => k === 'service_area' || k === 'online';
export type ListingStatus = 'draft' | 'live' | 'paused' | 'blocked';
export type CheckName = 'phone' | 'address' | 'zips' | 'content';
export type CheckResult = { check: CheckName; ok: boolean; message: string };

export interface ListingInput {
  name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  kind: ListingKind;
  category: string;
  product: string;
  savings: string;
  minAge: number;
  when: string;
  howToClaim: string;
  servedZips: string[];
  /** Storage paths ("<owner id>/<file>") in the listing-photos bucket, up to MAX_PHOTOS. Optional; live as soon as saved. */
  photos: string[];
}

export const MAX_PHOTOS = 3;

export const INPUT_KEYS = [
  'name', 'phone', 'street', 'city', 'state', 'zip', 'kind', 'category', 'product', 'savings', 'minAge', 'when', 'howToClaim', 'servedZips', 'photos',
] as const satisfies readonly (keyof ListingInput)[];

/** Only the fields a business may write. Anything else in a request (id, owner, status, checks) is dropped. */
export function pickInput<T extends Partial<ListingInput>>(x: T): T extends ListingInput ? ListingInput : Partial<ListingInput> {
  const src = x as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of INPUT_KEYS) if (src[k] !== undefined) out[k] = src[k];
  return out as never;
}

export interface BusinessListing extends ListingInput {
  id: string;
  ownerId: string;
  status: ListingStatus;
  checks: CheckResult[];
  updatedAt: string;
}

/** What a shopper may see. No owner id, no check details, no street for comes-to-you businesses. */
export interface PublicListing {
  id: string;
  name: string;
  phone: string;
  street: string | null;
  city: string;
  state: string;
  zip: string;
  kind: ListingKind;
  category: string;
  product: string;
  savings: string;
  minAge: number;
  when: string;
  howToClaim: string;
  servedZips: string[];
  photos: string[];
  /** The business's ZIP centre, from the server (for distances anywhere in the US). */
  lat?: number | null;
  lng?: number | null;
}

export function toPublic(l: BusinessListing): PublicListing {
  return {
    id: l.id, name: l.name, phone: l.phone, street: hidesStreet(l.kind) ? null : l.street, city: l.city, state: l.state,
    zip: l.zip, kind: l.kind, category: l.category, product: l.product, savings: l.savings, minAge: l.minAge, when: l.when,
    howToClaim: l.howToClaim, servedZips: l.servedZips, photos: l.photos ?? [],
  };
}
