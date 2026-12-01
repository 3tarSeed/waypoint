/** Who is signed in to the portal. DemoAuth for the walkthrough; Supabase email sign-in replaces it in Task 7. */
export interface PortalAuth {
  current(): { ownerId: string; email: string } | null;
  signIn(email: string): Promise<void>;
  signOut(): Promise<void>;
}

export class DemoAuth implements PortalAuth {
  private user: { ownerId: string; email: string } | null = null;
  current() { return this.user; }
  async signIn(email: string) { this.user = { ownerId: email.trim().toLowerCase(), email: email.trim() }; }
  async signOut() { this.user = null; }
}
