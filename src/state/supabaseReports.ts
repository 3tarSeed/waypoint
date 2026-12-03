import type { SupabaseClient } from '@supabase/supabase-js';
import type { Report, ReportReason } from '../domain/types';
import type { NewReport, ReportsStore } from './stores';

type Row = { id: string; offer_id: string; store_id: string; outcome: 'worked' | 'didnt'; reason: ReportReason | null; created_at: string; reporter: string; mine: boolean };

/** Shoppers' reports in Supabase. The phone signs in anonymously (hidden id, no account) the first time it reports. */
export class SupabaseReportsStore implements ReportsStore {
  private signedIn: Promise<void> | null = null;
  constructor(private sb: SupabaseClient) {}

  private ensureSignedIn() {
    this.signedIn ??= (async () => {
      const { data } = await this.sb.auth.getSession();
      if (data.session) return;
      const { error } = await this.sb.auth.signInAnonymously();
      if (error) throw new Error(error.message);
    })().catch((e) => { this.signedIn = null; throw e; });
    return this.signedIn;
  }

  async load(): Promise<Report[]> {
    // Signed in (if possible) so the shopper's own reports are recognised; reading works either way.
    await this.ensureSignedIn().catch(() => {});
    const { data, error } = await this.sb.from('public_reports').select('*');
    if (error) throw new Error(error.message);
    return (data as Row[]).map((r) => ({
      id: r.id, userId: r.mine ? 'me' : r.reporter, offerId: r.offer_id, storeId: r.store_id, outcome: r.outcome,
      ...(r.reason ? { reason: r.reason } : {}), at: r.created_at, trusted: false,
    }));
  }

  async add(r: NewReport): Promise<string> {
    await this.ensureSignedIn();
    const { data, error } = await this.sb.from('deal_reports')
      .insert({ offer_id: r.offerId, store_id: r.storeId, outcome: r.outcome, reason: r.reason ?? null }).select('id').single();
    if (error) throw new Error(error.message);
    return (data as { id: string }).id;
  }

  async remove(id: string) {
    const { error } = await this.sb.from('deal_reports').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
}
