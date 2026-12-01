import type { ListingRepo } from '../../shared/listings/repo';
import { NotOwnerError } from '../../shared/listings/repo';
import type { BusinessListing, ListingInput, PublicListing } from '../../shared/listings/types';

/** Talks to the demo memory API (demo-server). Used only for the walkthrough before Supabase is turned on. */
export class HttpListingRepo implements ListingRepo {
  constructor(private base: string) {}
  private async call<T>(path: string, ownerId: string | null, body?: unknown): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(ownerId ? { 'x-owner': ownerId } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 403) throw new NotOwnerError();
    if (!res.ok) throw new Error(await res.text());
    return res.json() as Promise<T>;
  }
  create(o: string, input: ListingInput) { return this.call<BusinessListing>('/listings', o, input); }
  update(o: string, id: string, input: ListingInput) { return this.call<BusinessListing>(`/listings/${id}`, o, input); }
  publish(o: string, id: string) { return this.call<BusinessListing>(`/listings/${id}/publish`, o, {}); }
  pause(o: string, id: string) { return this.call<BusinessListing>(`/listings/${id}/pause`, o, {}); }
  resume(o: string, id: string) { return this.call<BusinessListing>(`/listings/${id}/resume`, o, {}); }
  listMine(o: string) { return this.call<BusinessListing[]>('/mine', o); }
  liveListings() { return this.call<PublicListing[]>('/live', null); }
}
