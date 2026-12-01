import { rowToPublic } from './rowMapping';
import type { PublicListing } from './types';

/** Shopper-side reader: live listings from Supabase's public view, with the public key only. No sign-in, no writes. */
export class PublicListingsRest {
  constructor(private url: string, private key: string, private fetchFn: typeof fetch = fetch) {}
  async liveListings(): Promise<PublicListing[]> {
    const res = await this.fetchFn(`${this.url}/rest/v1/public_listings?select=*`, {
      headers: { apikey: this.key, authorization: `Bearer ${this.key}` },
    });
    if (!res.ok) throw new Error(`Listings request failed: ${res.status} ${await res.text()}`);
    return ((await res.json()) as Parameters<typeof rowToPublic>[0][]).map(rowToPublic);
  }
}
