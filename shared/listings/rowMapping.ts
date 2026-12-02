import type { BusinessListing, CheckResult, ListingInput, PublicListing } from './types';

/** Database row (snake_case) <-> app shape. Shared by the Supabase and Postgres repos. */
export type ListingRow = {
  id: string; owner_id: string; status: BusinessListing['status']; checks: CheckResult[]; name: string; phone: string; street: string;
  city: string; state: string; zip: string; kind: BusinessListing['kind']; category: string; product: string; savings: string;
  min_age: number; when: string; how_to_claim: string; served_zips: string[]; photos?: string[]; updated_at: string | Date;
};

export const inputToRow = (i: ListingInput) => ({
  name: i.name, phone: i.phone, street: i.street, city: i.city, state: i.state, zip: i.zip, kind: i.kind, category: i.category,
  product: i.product, savings: i.savings, min_age: i.minAge, when: i.when, how_to_claim: i.howToClaim, served_zips: i.servedZips, photos: i.photos ?? [],
});

export const rowToListing = (r: ListingRow): BusinessListing => ({
  id: r.id, ownerId: r.owner_id, status: r.status, checks: r.checks ?? [], name: r.name, phone: r.phone, street: r.street, city: r.city,
  state: r.state, zip: r.zip, kind: r.kind, category: r.category, product: r.product, savings: r.savings, minAge: r.min_age,
  when: r.when, howToClaim: r.how_to_claim, servedZips: r.served_zips, photos: r.photos ?? [], updatedAt: new Date(r.updated_at).toISOString(),
});

export const rowToPublic = (r: Omit<ListingRow, 'owner_id' | 'status' | 'checks' | 'updated_at'> & { street: string | null; lat?: number | null; lng?: number | null }): PublicListing => ({
  id: r.id, name: r.name, phone: r.phone, street: r.street, city: r.city, state: r.state, zip: r.zip, kind: r.kind, category: r.category,
  product: r.product, savings: r.savings, minAge: r.min_age, when: r.when, howToClaim: r.how_to_claim, servedZips: r.served_zips,
  photos: r.photos ?? [], lat: r.lat ?? null, lng: r.lng ?? null,
});
