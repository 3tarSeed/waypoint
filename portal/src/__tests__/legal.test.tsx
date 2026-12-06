import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { MemoryListingRepo } from '../../../shared/listings/memoryRepo';
import { App } from '../App';
import { DemoAuth } from '../auth';

const show = (path: string, auth = new DemoAuth()) => {
  render(<App repo={new MemoryListingRepo()} auth={auth} path={path} />);
  return { auth, user: userEvent.setup() };
};

describe('Policy pages Google Play links to', () => {
  it('gooddealahead.com/privacy shows the privacy policy with the contact address', () => {
    show('/privacy');
    expect(screen.getByRole('heading', { name: 'Waypoint Privacy Policy' })).toBeTruthy();
    expect(screen.getAllByText(/adam@goudatech\.com/).length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Email')).toBeNull();
  });

  it('the privacy policy says saved favorites stay on the phone', () => {
    show('/privacy');
    expect(screen.getByText('the deals you save with the heart')).toBeTruthy();
    expect(screen.getByText(/removes your ZIP code, age range, memberships and saved deals/)).toBeTruthy();
  });

  it('gooddealahead.com/terms shows the terms of service', () => {
    show('/terms');
    expect(screen.getByRole('heading', { name: 'Waypoint Terms of Service' })).toBeTruthy();
  });

  it('every page links to the privacy policy, terms and account deletion', () => {
    show('/');
    expect(screen.getByRole('link', { name: 'Privacy policy' }).getAttribute('href')).toBe('/privacy');
    expect(screen.getByRole('link', { name: 'Terms of service' }).getAttribute('href')).toBe('/terms');
    expect(screen.getByRole('link', { name: 'Delete your account' }).getAttribute('href')).toBe('/delete-account');
  });
});

describe('Deleting an account on the web (Google Play requires a web link)', () => {
  it('explains what is deleted and asks the business to sign in first', () => {
    show('/delete-account');
    expect(screen.getByRole('heading', { name: 'Delete your Waypoint account' })).toBeTruthy();
    expect(screen.getByText(/your sign-in, all your listings and their photos/)).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('a signed-in business confirms, and the account is deleted', async () => {
    const auth = new DemoAuth();
    const del = vi.spyOn(auth, 'deleteAccount');
    const { user } = show('/delete-account', auth);
    await user.type(screen.getByLabelText('Email'), 'owner@bakery.test');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
    expect(del).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Yes, delete everything' }));
    expect(del).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Your account and listings have been deleted.')).toBeTruthy();
  });

  it('a failed delete says so and offers to try again', async () => {
    const auth = new DemoAuth();
    vi.spyOn(auth, 'deleteAccount').mockRejectedValue(new Error('boom'));
    const { user } = show('/delete-account', auth);
    await user.type(screen.getByLabelText('Email'), 'owner@bakery.test');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete everything' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Couldn't delete your account/)).toBeTruthy();
  });
});
