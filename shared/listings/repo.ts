import type { BusinessListing, ListingInput, PublicListing } from './types';

export class NotOwnerError extends Error {
  constructor() {
    super('Only the business that owns this listing can change it.');
    this.name = 'NotOwnerError';
  }
}

/** The business's sign-in has ended (expired or revoked); they need to sign in again. */
export class SignedOutError extends Error {
  constructor() { super('You have been signed out.'); }
}

export interface ListingRepo {
  create(ownerId: string, input: ListingInput): Promise<BusinessListing>;
  update(ownerId: string, id: string, input: ListingInput): Promise<BusinessListing>;
  publish(ownerId: string, id: string): Promise<BusinessListing>;
  pause(ownerId: string, id: string): Promise<BusinessListing>;
  resume(ownerId: string, id: string): Promise<BusinessListing>;
  listMine(ownerId: string): Promise<BusinessListing[]>;
  /** Shopper read: live listings only, public fields only. */
  liveListings(): Promise<PublicListing[]>;
}
