import type { SupabaseClient } from '@supabase/supabase-js';

export type BusinessUser = { ownerId: string; email: string };

/** A sign-in problem the business can act on; the message is shown as is. */
export class BusinessAuthError extends Error {}

/** Business sign-in in the app: an emailed 6-digit code (no link back into the app needed). */
export interface BusinessAuth {
  current(): BusinessUser | null;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  onChange(cb: () => void): () => void;
}

export class SupabaseBusinessAuth implements BusinessAuth {
  private user: BusinessUser | null = null;
  private listeners = new Set<() => void>();

  constructor(private sb: SupabaseClient) {
    const set = (s: { user: { id: string; email?: string } } | null) => {
      this.user = s ? { ownerId: s.user.id, email: s.user.email ?? '' } : null;
      this.listeners.forEach((l) => l());
    };
    let heard = false;
    sb.auth.onAuthStateChange((_event, session) => { heard = true; set(session); });
    // The saved session is only the starting point: a sign-in that lands first must not be undone by it.
    sb.auth.getSession().then(({ data }) => { if (!heard) set(data.session); });
  }

  current() { return this.user; }

  async sendCode(email: string) {
    const { error } = await this.sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
    if (error) throw new BusinessAuthError(`Couldn't send the code. ${/rate limit/i.test(error.message) ? 'Too many tries; wait a few minutes.' : 'Try again in a few minutes.'}`);
  }

  async verifyCode(email: string, code: string) {
    const { error } = await this.sb.auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ''), type: 'email' });
    if (error) throw new BusinessAuthError('That code is wrong or has expired. Check the newest email from Waypoint, or send a new code.');
  }

  async signOut() { await this.sb.auth.signOut(); }

  onChange(cb: () => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
}
