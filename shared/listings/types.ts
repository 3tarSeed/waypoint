export type ListingKind = 'storefront' | 'service_area' | 'both';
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
}

export function toPublic(l: BusinessListing): PublicListing {
  return {
    id: l.id, name: l.name, phone: l.phone, street: l.kind === 'service_area' ? null : l.street, city: l.city, state: l.state,
    zip: l.zip, kind: l.kind, category: l.category, product: l.product, savings: l.savings, minAge: l.minAge, when: l.when,
    howToClaim: l.howToClaim, servedZips: l.servedZips,
  };
}
