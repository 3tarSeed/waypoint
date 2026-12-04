import type { SupabaseClient } from '@supabase/supabase-js';

export type BusinessUser = { ownerId: string; email: string };

/** A sign-in problem the business can act on; the message is shown as is. */
export class BusinessAuthError extends Error {}

/** Business sign-in in the app: an emailed 6-digit code (no link back into the app needed). */
export interface BusinessAuth {
  current(): BusinessUser | null;
  /** False until the saved session on this phone has been checked. */
  ready(): boolean;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  /** Deletes this account, its listings and photos for good (server side), then signs out on this phone. */
  deleteAccount(): Promise<void>;
  /** Called only when the signed-in business changes (sign-in, sign-out, a different account), not on token refreshes. */
  onChange(cb: () => void): () => void;
  dispose(): void;
}

type SbError = { message?: string; code?: string; status?: number; name?: string } | null;
const isNetwork = (e: SbError) => !!e && (!e.status || /fetch|network/i.test(`${e.name} ${e.message}`));

export class SupabaseBusinessAuth implements BusinessAuth {
  private user: BusinessUser | null = null;
  private checked = false;
  private listeners = new Set<() => void>();
  private unsubscribe: () => void;

  constructor(private sb: SupabaseClient) {
    let heard = false;
    const set = (s: { user: { id: string; email?: string } } | null) => {
      const next = s ? { ownerId: s.user.id, email: s.user.email ?? '' } : null;
      const changed = next?.ownerId !== this.user?.ownerId || !this.checked;
      this.user = next;
      this.checked = true;
      if (changed) this.listeners.forEach((l) => l());
    };
    const { data } = sb.auth.onAuthStateChange((_event, session) => { heard = true; set(session); });
    this.unsubscribe = () => data.subscription.unsubscribe();
    // The saved session is only the starting point: a sign-in that lands first must not be undone by it.
    sb.auth.getSession().then(({ data: d }) => { if (!heard) set(d.session); }, () => { if (!heard) set(null); });
  }

  current() { return this.user; }
  ready() { return this.checked; }

  async sendCode(email: string) {
    const { error } = await this.sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    if (!error) return;
    const e = error as SbError;
    if (e?.code === 'over_request_rate_limit' || /only request this after/i.test(e?.message ?? '')) {
      throw new BusinessAuthError("Couldn't send the code. Please wait a minute before asking for another code.");
    }
    if (e?.code === 'over_email_send_rate_limit' || /rate limit/i.test(e?.message ?? '')) {
      throw new BusinessAuthError("Couldn't send the code. Too many codes were sent; please try again in an hour.");
    }
    if (isNetwork(e)) throw new BusinessAuthError("Couldn't send the code. Check your connection and try again.");
    throw new BusinessAuthError("Couldn't send the code. Try again in a few minutes.");
  }

  async verifyCode(email: string, code: string) {
    const { error } = await this.sb.auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' });
    if (!error) return;
    if (isNetwork(error as SbError)) throw new BusinessAuthError("Couldn't reach Waypoint. Check your connection and try the same code again.");
    throw new BusinessAuthError('That code is wrong or has expired. Check the newest email from Waypoint, or send a new code.');
  }

  // 'local' removes the session from this phone first, so signing out works even without a connection.
  async signOut() { await this.sb.auth.signOut({ scope: 'local' }); }

  async deleteAccount() {
    const { error } = await this.sb.functions.invoke('delete-account', { method: 'POST' });
    if (error) {
      const network = /fetch|network/i.test(`${(error as SbError)?.name} ${(error as SbError)?.message}`);
      throw new BusinessAuthError(network
        ? "Couldn't delete your account. Check your connection and try again."
        : "Couldn't delete your account. Please try again in a few minutes.");
    }
    await this.signOut();
  }

  onChange(cb: () => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }

  dispose() { this.unsubscribe(); this.listeners.clear(); }
}
