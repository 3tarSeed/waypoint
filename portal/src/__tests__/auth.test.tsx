import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { vi } from 'vitest';
import { MemoryListingRepo } from '../../../shared/listings/memoryRepo';
import { App } from '../App';
import { SupabaseAuth, type PortalAuth } from '../auth';

type Listener = (event: string, session: { user: { id: string; email: string } } | null) => void;

function fakeSupabase() {
  let listener: Listener = () => {};
  const auth = {
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    onAuthStateChange: vi.fn((cb: Listener) => { listener = cb; return { data: { subscription: { unsubscribe: vi.fn() } } }; }),
    signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  };
  return { client: { auth } as never, auth, fire: (s: Parameters<Listener>[1]) => listener(s ? 'SIGNED_IN' : 'SIGNED_OUT', s) };
}

describe('Supabase sign-in for businesses', () => {
  it('emails a sign-in link that comes back to this page', async () => {
    const sb = fakeSupabase();
    const a = new SupabaseAuth(sb.client, 'https://portal.example');
    await a.signIn('  Owner@Bakery.test ');
    expect(sb.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'Owner@Bakery.test', options: { emailRedirectTo: 'https://portal.example' } });
    expect(a.current()).toBeNull();
  });

  it('reports the signed-in business by its Supabase user id', async () => {
    const sb = fakeSupabase();
    const a = new SupabaseAuth(sb.client, 'https://portal.example');
    const seen = vi.fn();
    a.onChange(seen);
    sb.fire({ user: { id: 'uuid-1', email: 'owner@bakery.test' } });
    expect(a.current()).toEqual({ ownerId: 'uuid-1', email: 'owner@bakery.test' });
    expect(seen).toHaveBeenCalled();
    sb.fire(null);
    expect(a.current()).toBeNull();
  });

  it('a sign-in failure is shown, not swallowed', async () => {
    const sb = fakeSupabase();
    sb.auth.signInWithOtp.mockResolvedValueOnce({ error: { message: 'Email rate limit exceeded' } });
    await expect(new SupabaseAuth(sb.client, 'https://p').signIn('a@b.test')).rejects.toThrow('Email rate limit exceeded');
  });

  it('the portal says to check email, then opens the listings when the link is used', async () => {
    const sb = fakeSupabase();
    const auth: PortalAuth = new SupabaseAuth(sb.client, 'https://portal.example');
    render(<App repo={new MemoryListingRepo()} auth={auth} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'owner@bakery.test');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/We emailed a sign-in link to owner@bakery.test/)).toBeInTheDocument();
    await act(async () => sb.fire({ user: { id: 'uuid-1', email: 'owner@bakery.test' } }));
    expect(await screen.findByText('You have no listings yet.')).toBeInTheDocument();
  });

  it('the portal shows why sign-in failed and lets them try again', async () => {
    const sb = fakeSupabase();
    sb.auth.signInWithOtp.mockResolvedValueOnce({ error: { message: 'Email rate limit exceeded' } });
    render(<App repo={new MemoryListingRepo()} auth={new SupabaseAuth(sb.client, 'https://p')} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'owner@bakery.test');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't send the sign-in email. Try again in a few minutes.");
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  });

  it('explains an expired or used sign-in link instead of showing a bare form', async () => {
    window.history.replaceState(null, '', '/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    const sb = fakeSupabase();
    render(<App repo={new MemoryListingRepo()} auth={new SupabaseAuth(sb.client, 'https://p')} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That sign-in link has expired or was already used. Enter your email below and we will send a new one.');
    expect(window.location.hash).toBe('');
  });
});

describe('Supabase account deletion for businesses', () => {
  it('calls the delete-account function, then signs out on this device', async () => {
    const sb = fakeSupabase();
    const invoke = vi.fn().mockResolvedValue({ data: { deleted: true }, error: null });
    (sb.client as unknown as { functions: unknown }).functions = { invoke };
    await new SupabaseAuth(sb.client, 'https://portal.example').deleteAccount();
    expect(invoke).toHaveBeenCalledWith('delete-account', { method: 'POST' });
    expect(sb.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('a failed delete throws and stays signed in', async () => {
    const sb = fakeSupabase();
    (sb.client as unknown as { functions: unknown }).functions = { invoke: vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } }) };
    await expect(new SupabaseAuth(sb.client, 'https://portal.example').deleteAccount()).rejects.toThrow();
    expect(sb.auth.signOut).not.toHaveBeenCalled();
  });
});
