import type { SupabaseClient } from '@supabase/supabase-js';
import { NotOwnerError, SignedOutError, type ListingRepo } from './repo';
import { inputToRow, rowToListing, rowToPublic, type ListingRow } from './rowMapping';
import type { ListingInput } from './types';

/** Real backend. The signed-in Supabase session decides the owner; the ownerId argument is only a cross-check. */
export class SupabaseListingRepo implements ListingRepo {
  constructor(private sb: SupabaseClient) {}

  private async me(ownerId: string) {
    const { data, error } = await this.sb.auth.getUser();
    // No status (or 0) means the request never reached Supabase: a connection problem, not a dead session.
    if (error && !(error as { status?: number }).status) throw new Error(error.message);
    if (error || !data.user) throw new SignedOutError();
    if (data.user.id !== ownerId) throw new NotOwnerError();
  }
  private async rpc(ownerId: string, fn: string, id: string) {
    await this.me(ownerId);
    const { data, error } = await this.sb.rpc(fn, { p_id: id });
    if (error) throw /not your listing/.test(error.message) ? new NotOwnerError() : new Error(error.message);
    return rowToListing(data as ListingRow);
  }

  async create(ownerId: string, input: ListingInput) {
    await this.me(ownerId);
    const { data, error } = await this.sb.from('business_listings').insert(inputToRow(input)).select().single();
    if (error) throw new Error(error.message);
    return rowToListing(data as ListingRow);
  }
  async update(ownerId: string, id: string, input: ListingInput) {
    await this.me(ownerId);
    const { data, error } = await this.sb.from('business_listings').update(inputToRow(input)).eq('id', id).select();
    if (error) throw new Error(error.message);
    if (!data?.length) throw new NotOwnerError();
    return rowToListing(data[0] as ListingRow);
  }
  publish(ownerId: string, id: string) { return this.rpc(ownerId, 'publish_listing', id); }
  pause(ownerId: string, id: string) { return this.rpc(ownerId, 'pause_listing', id); }
  resume(ownerId: string, id: string) { return this.rpc(ownerId, 'resume_listing', id); }
  async listMine(ownerId: string) {
    await this.me(ownerId);
    const { data, error } = await this.sb.from('business_listings').select().order('updated_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as ListingRow[]).map(rowToListing);
  }
  async liveListings() {
    const { data, error } = await this.sb.from('public_listings').select();
    if (error) throw new Error(error.message);
    return (data as Parameters<typeof rowToPublic>[0][]).map(rowToPublic);
  }
}
