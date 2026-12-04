import type { SupabaseClient } from '@supabase/supabase-js';

export type PortalUser = { ownerId: string; email: string };

/** Who is signed in to the portal. DemoAuth for the walkthrough; SupabaseAuth (emailed sign-in link) for real businesses. */
export interface PortalAuth {
  current(): PortalUser | null;
  /** Demo: signs in at once. Supabase: emails a link; the sign-in arrives later through onChange. */
  signIn(email: string): Promise<void>;
  signOut(): Promise<void>;
  /** Deletes this account, its listings and photos for good, then signs out. */
  deleteAccount(): Promise<void>;
  onChange(cb: () => void): () => void;
}

export class DemoAuth implements PortalAuth {
  private user: PortalUser | null = null;
  private listeners = new Set<() => void>();
  current() { return this.user; }
  async signIn(email: string) { this.user = { ownerId: email.trim().toLowerCase(), email: email.trim() }; this.emit(); }
  async signOut() { this.user = null; this.emit(); }
  async deleteAccount() { await this.signOut(); }
  onChange(cb: () => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
  private emit() { this.listeners.forEach((l) => l()); }
}

export class SupabaseAuth implements PortalAuth {
  private user: PortalUser | null = null;
  private listeners = new Set<() => void>();

  constructor(private sb: SupabaseClient, private returnTo: string) {
    const set = (s: { user: { id: string; email?: string } } | null) => {
      this.user = s ? { ownerId: s.user.id, email: s.user.email ?? '' } : null;
      this.listeners.forEach((l) => l());
    };
    sb.auth.getSession().then(({ data }) => set(data.session));
    sb.auth.onAuthStateChange((_event, session) => set(session));
  }

  current() { return this.user; }
  async signIn(email: string) {
    const { error } = await this.sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: this.returnTo } });
    if (error) throw new Error(error.message);
  }
  async signOut() { await this.sb.auth.signOut(); }
  async deleteAccount() {
    const { error } = await this.sb.functions.invoke('delete-account', { method: 'POST' });
    if (error) throw new Error(error.message);
    await this.sb.auth.signOut({ scope: 'local' });
  }
  onChange(cb: () => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
}
