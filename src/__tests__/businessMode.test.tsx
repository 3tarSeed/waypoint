import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SignedOutError } from '../../shared/listings/repo';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { SAMPLE_HANDYMAN } from '../../shared/listings/sampleBusinesses';
import { MemoryPhotoStore } from '../../shared/listings/photos';
import { BusinessAuthError, SupabaseBusinessAuth, type BusinessAuth } from '../business/auth';
import { BusinessHome } from '../screens/business/BusinessHome';
import { SampleAppStateProvider as AppStateProvider } from '../testing/SampleAppState';
import { ListingsSourceProvider } from '../state/ListingsSource';
import { TodayScreen } from '../screens/TodayScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn(() => true);
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace, canGoBack: mockCanGoBack }) }));
beforeEach(() => { mockPush.mockClear(); mockBack.mockClear(); });

type Session = { user: { id: string; email: string } } | null;
function fakeSupabase(saved: Session = null) {
  let listener: (e: string, s: Session) => void = () => {};
  const auth = {
    emit: (e: string, sess: Session) => listener(e, sess),
    getSession: jest.fn().mockResolvedValue({ data: { session: saved } }),
    onAuthStateChange: jest.fn((cb: typeof listener) => { listener = cb; return { data: { subscription: { unsubscribe: jest.fn() } } }; }),
    signInWithOtp: jest.fn().mockResolvedValue({ error: null }),
    verifyOtp: jest.fn(async ({ email, token }: { email: string; token: string }) => {
      if (token !== '123456') return { data: {}, error: { message: 'Token has expired or is invalid', code: 'otp_expired', status: 403 } };
      const session = { user: { id: 'owner-1', email } };
      listener('SIGNED_IN', session);
      return { data: { session }, error: null };
    }),
    signOut: jest.fn(async () => { listener('SIGNED_OUT', null); return { error: null }; }),
    getUser: jest.fn(),
  };
  return { client: { auth } as never, auth };
}

const mockPick = jest.fn(async (): Promise<ArrayBuffer | null> => new Uint8Array([255, 216, 255]).buffer);
let photoStore = new MemoryPhotoStore();
beforeEach(() => { photoStore = new MemoryPhotoStore(); mockPick.mockClear(); });
const mount = async (auth: BusinessAuth, repo = new MemoryListingRepo()) => {
  await render(<BusinessHome auth={auth} repo={repo} photos={photoStore} pickPhoto={mockPick} photoUrl={(p) => `https://photos.test/${p}`} />);
  return repo;
};

async function signIn() {
  await fireEvent.changeText(screen.getByLabelText('Email'), 'owner@bakery.test');
  await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
  await fireEvent.changeText(await screen.findByLabelText('6-digit code'), '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
}

async function fillHandyman() {
  const t = (label: string, v: string) => fireEvent.changeText(screen.getByLabelText(label), v);
  await t('Business name', SAMPLE_HANDYMAN.name);
  await t('Phone', SAMPLE_HANDYMAN.phone);
  await t('Street address', SAMPLE_HANDYMAN.street);
  await t('City', SAMPLE_HANDYMAN.city);
  await t('State', SAMPLE_HANDYMAN.state);
  await t('ZIP code', SAMPLE_HANDYMAN.zip);
  await fireEvent.press(screen.getByRole('radio', { name: 'We come to you' }));
  await t('Category', SAMPLE_HANDYMAN.category);
  await t('Product or service', SAMPLE_HANDYMAN.product);
  await t('Senior discount', SAMPLE_HANDYMAN.savings);
  await t('Minimum age', String(SAMPLE_HANDYMAN.minAge));
  await t('Days and times the discount applies', SAMPLE_HANDYMAN.when);
  await t('How to claim it', SAMPLE_HANDYMAN.howToClaim);
  await t('ZIP codes you serve', SAMPLE_HANDYMAN.servedZips.join(', '));
}

describe('Business sign-in with an emailed code', () => {
  it('asks Supabase to email a code, creating the account on first use', async () => {
    const sb = fakeSupabase();
    await new SupabaseBusinessAuth(sb.client).sendCode('  Owner@Bakery.test ');
    expect(sb.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'Owner@Bakery.test', options: { shouldCreateUser: true } });
  });

  it('checks the code as an email code and reports the business by its user id', async () => {
    const sb = fakeSupabase();
    const a = new SupabaseBusinessAuth(sb.client);
    await a.verifyCode('owner@bakery.test', ' 123 456 ');
    expect(sb.auth.verifyOtp).toHaveBeenCalledWith({ email: 'owner@bakery.test', token: '123456', type: 'email' });
    expect(a.current()).toEqual({ ownerId: 'owner-1', email: 'owner@bakery.test' });
  });

  it('a wrong or expired code is a plain-language error', async () => {
    const a = new SupabaseBusinessAuth(fakeSupabase().client);
    await expect(a.verifyCode('owner@bakery.test', '000000')).rejects.toBeInstanceOf(BusinessAuthError);
    await expect(a.verifyCode('owner@bakery.test', '000000')).rejects.toThrow('That code is wrong or has expired.');
  });

  it('the screen walks from email to code to your listings', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    expect(screen.getByText('List a discount for older customers')).toBeTruthy();
    await signIn();
    expect(await screen.findByText('You have no listings yet.')).toBeTruthy();
  });

  it('says where the code went and lets the business send a new one', async () => {
    const sb = fakeSupabase();
    await mount(new SupabaseBusinessAuth(sb.client));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'owner@bakery.test');
    await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
    expect(await screen.findByText('We emailed a 6-digit code to owner@bakery.test. It works for one hour.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Send a new code' }));
    expect(sb.auth.signInWithOtp).toHaveBeenCalledTimes(2);
  });

  it('a wrong code is explained and the business can try again', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'owner@bakery.test');
    await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
    await fireEvent.changeText(await screen.findByLabelText('6-digit code'), '000000');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect((await screen.findByRole('alert')).props.children).toContain('That code is wrong or has expired.');
    await fireEvent.changeText(screen.getByLabelText('6-digit code'), '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('You have no listings yet.')).toBeTruthy();
  });

  it('a failed email send is shown, not swallowed', async () => {
    const sb = fakeSupabase();
    sb.auth.signInWithOtp.mockResolvedValueOnce({ error: { message: 'Email rate limit exceeded' } });
    await mount(new SupabaseBusinessAuth(sb.client));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'owner@bakery.test');
    await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
    expect((await screen.findByRole('alert')).props.children).toContain("Couldn't send the code.");
  });

  it('signing out goes back to the sign-in screen', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await screen.findByText('You have no listings yet.');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('List a discount for older customers')).toBeTruthy();
  });
});

describe('Business listings in the app', () => {
  it('a business publishes a mobile service from the phone', async () => {
    const repo = await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    const card = await screen.findByTestId('my-listing-0');
    expect(within(card).getByText('Live')).toBeTruthy();
    expect(within(card).getByText('Serves 20850, 20852, 20854, 20877')).toBeTruthy();
    expect((await repo.liveListings())[0].street).toBeNull();
  });

  it('marks required fields and shows an example under every field', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    expect(screen.getByText('Fields marked * are required.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'We come to you' }));
    for (const label of ['Business name', 'Phone', 'Street address', 'City', 'State', 'ZIP code', 'Category', 'Product or service',
      'Senior discount', 'Minimum age', 'Days and times the discount applies', 'How to claim it', 'ZIP codes you serve']) {
      expect(screen.getByText(`${label} *`)).toBeTruthy();
      expect(screen.getByLabelText(label).props.accessibilityHint).toMatch(/^For example/);
    }
  });

  it('publishing with missing fields lists what to fix and saves nothing', async () => {
    const repo = await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fireEvent.changeText(screen.getByLabelText('Business name'), 'Half Done');
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Phone number is required.')).toBeTruthy();
    expect(within(alert).getByText('How to claim it is required.')).toBeTruthy();
    expect(await repo.listMine('owner-1')).toEqual([]);
  });

  it('an online business needs no served ZIP codes', async () => {
    const repo = await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('radio', { name: 'Online — customers order from our website or by phone' }));
    expect(screen.queryByLabelText('ZIP codes you serve')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    const [l] = await repo.liveListings();
    expect(l.kind).toBe('online');
    expect(l.servedZips).toEqual([]);
  });

  it('a business edits, pauses and resumes a deal', async () => {
    const repo = await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    await fireEvent.changeText(screen.getByLabelText('Senior discount'), '20% off labor');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('20% off labor')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pause Sample Handyman Service' }));
    expect(await screen.findByText('Paused')).toBeTruthy();
    expect(await repo.liveListings()).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Resume Sample Handyman Service' }));
    expect(await screen.findByText('Live')).toBeTruthy();
  });

  it('a blocked listing says why', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.changeText(screen.getByLabelText('Street address'), 'PO Box 9');
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Not live: Use a street address, not a P.O. box.')).toBeTruthy();
  });

  it('a failed save says so and keeps what the business typed', async () => {
    const repo = new MemoryListingRepo();
    repo.create = jest.fn().mockRejectedValueOnce(new Error('network down')).mockImplementation(MemoryListingRepo.prototype.create.bind(repo));
    await mount(new SupabaseBusinessAuth(fakeSupabase().client), repo);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect((await screen.findByRole('alert')).props.children).toContain("Couldn't save. Check your connection and try again.");
    expect(screen.getByLabelText('Business name').props.value).toBe(SAMPLE_HANDYMAN.name);
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Live')).toBeTruthy();
  });

  it('Back to deals leaves the business area', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to deals' }));
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('Finding the business area', () => {
  it('Today invites businesses to list their discount', async () => {
    await render(
      <AppStateProvider>
        <ListingsSourceProvider repo={new MemoryListingRepo()}>
          <TodayScreen />
        </ListingsSourceProvider>
      </AppStateProvider>,
    );
    await act(async () => {});
    await fireEvent.press(screen.getByRole('button', { name: 'Own a business? List a discount for older customers, free' }));
    expect(mockPush).toHaveBeenCalledWith('/business');
  });
});

describe('Review fixes', () => {
  it('a token refresh while filling in the form keeps everything typed', async () => {
    const sb = fakeSupabase();
    await mount(new SupabaseBusinessAuth(sb.client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fireEvent.changeText(screen.getByLabelText('Business name'), 'Slow Typist Bakery');
    await act(async () => sb.auth.emit('TOKEN_REFRESHED', { user: { id: 'owner-1', email: 'owner@bakery.test' } }));
    expect(screen.getByLabelText('Business name').props.value).toBe('Slow Typist Bakery');
  });

  it('if publishing fails after the listing was saved, trying again does not create a duplicate', async () => {
    const repo = new MemoryListingRepo();
    const realPublish = repo.publish.bind(repo);
    repo.publish = jest.fn().mockRejectedValueOnce(new Error('network down')).mockImplementation(realPublish);
    await mount(new SupabaseBusinessAuth(fakeSupabase().client), repo);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await screen.findByRole('alert');
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await screen.findByText('Live');
    expect(await repo.listMine('owner-1')).toHaveLength(1);
  });

  it('two quick taps on Publish create one listing', async () => {
    const repo = await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    const btn = screen.getByRole('button', { name: 'Publish' });
    await act(async () => { fireEvent.press(btn); fireEvent.press(btn); });
    await screen.findByText('Live');
    expect(await repo.listMine('owner-1')).toHaveLength(1);
  });

  it('an edit that would take a live deal offline says so first, and saves only if confirmed', async () => {
    const repo = await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    await fireEvent.changeText(screen.getByLabelText('Street address'), 'PO Box 9');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    const warn = await screen.findByRole('alert');
    expect(within(warn).getByText('Saving this will take your deal off Waypoint until you fix:')).toBeTruthy();
    expect(within(warn).getByText('Use a street address, not a P.O. box.')).toBeTruthy();
    expect((await repo.liveListings())).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Save anyway' }));
    expect(await screen.findByText('Not live: Use a street address, not a P.O. box.')).toBeTruthy();
  });

  it('editing a blocked listing says that saving will publish it', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.changeText(screen.getByLabelText('Street address'), 'PO Box 9');
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    expect(screen.getByRole('button', { name: 'Save and publish' })).toBeTruthy();
  });

  it('problems are spoken by the screen reader', async () => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'owner@bakery.test');
    await fireEvent.press(screen.getByRole('button', { name: 'Send me a code' }));
    await fireEvent.changeText(await screen.findByLabelText('6-digit code'), '000000');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByRole('alert');
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('That code is wrong or has expired.'));
  });

  it('signing out works without a connection (removes the session on this phone)', async () => {
    const sb = fakeSupabase();
    const a = new SupabaseBusinessAuth(sb.client);
    await a.signOut();
    expect(sb.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('if the session has ended, the business is told to sign in again and keeps what they typed', async () => {
    const repo = new MemoryListingRepo();
    repo.create = jest.fn().mockRejectedValue(new SignedOutError());
    await mount(new SupabaseBusinessAuth(fakeSupabase().client), repo);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect((await screen.findByRole('alert')).props.children).toContain('You have been signed out. Sign in again');
    expect(screen.getByLabelText('Business name').props.value).toBe(SAMPLE_HANDYMAN.name);
  });

  it('a business already signed in on this phone goes straight to their listings, without a flash of the sign-in form', async () => {
    const sb = fakeSupabase({ user: { id: 'owner-1', email: 'owner@bakery.test' } });
    const auth = new SupabaseBusinessAuth(sb.client);
    await mount(auth);
    expect(screen.queryByText('List a discount for older customers')).toBeNull();
    expect(await screen.findByText('You have no listings yet.')).toBeTruthy();
  });

  it('a network failure while checking the code is not reported as a wrong code', async () => {
    const sb = fakeSupabase();
    sb.auth.verifyOtp.mockResolvedValueOnce({ data: {}, error: { message: 'Failed to fetch', name: 'AuthRetryableFetchError', status: 0 } } as never);
    await expect(new SupabaseBusinessAuth(sb.client).verifyCode('a@b.test', '123456')).rejects.toThrow("Couldn't reach Waypoint. Check your connection");
  });

  it('asking for another code too soon says to wait', async () => {
    const sb = fakeSupabase();
    sb.auth.signInWithOtp.mockResolvedValueOnce({ error: { message: 'For security purposes, you can only request this after 42 seconds.', code: 'over_request_rate_limit' } });
    await expect(new SupabaseBusinessAuth(sb.client).sendCode('a@b.test')).rejects.toThrow('Please wait a minute before asking for another code.');
  });

  it('Back to deals goes home when there is no screen to go back to', async () => {
    mockCanGoBack.mockReturnValueOnce(false);
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to deals' }));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('at the largest text size a field name never ends up smaller than its example', async () => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client));
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    const label = screen.getByText('Business name *');
    const hint = screen.getByText('For example "Potomac Village Bakery".');
    const size = (el: { props: Record<string, any> }) => [el.props.style].flat(9).reduce((n: number, x: any) => x?.fontSize ?? n, 0);
    const largest = (el: { props: Record<string, any> }) => size(el) * (el.props.maxFontSizeMultiplier ?? 3.1);
    expect(largest(label)).toBeGreaterThanOrEqual(largest(hint));
  });
});

describe('Shoppers see business changes straight away', () => {
  it('publishing, pausing and resuming update the shopper deal list without waiting for the 30-second check', async () => {
    const { useListings } = require('../state/ListingsSource');
    const { Text } = require('react-native');
    const Probe = () => <Text testID="shopper-count">{useListings().listings.length}</Text>;
    const repo = new MemoryListingRepo();
    await render(
      <ListingsSourceProvider repo={repo}>
        <Probe />
        <BusinessHome auth={new SupabaseBusinessAuth(fakeSupabase().client)} repo={repo} photos={photoStore} pickPhoto={mockPick} photoUrl={(p) => p} />
      </ListingsSourceProvider>,
    );
    const live = () => Number(screen.getByTestId('shopper-count').props.children);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await screen.findByRole('button', { name: 'Pause Sample Handyman Service' });
    expect(live()).toBe(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Pause Sample Handyman Service' }));
    await screen.findByText('Paused');
    expect(live()).toBe(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Resume Sample Handyman Service' }));
    await screen.findByText('Live');
    expect(live()).toBe(1);
  });
});

describe('Polish: business mode', () => {
  const start = async (repo = new MemoryListingRepo()) => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client), repo);
    await signIn();
    return repo;
  };

  it('offers Try again when the listings could not load, and it works', async () => {
    const repo = new MemoryListingRepo();
    repo.listMine = jest.fn().mockRejectedValueOnce(new Error('offline')).mockImplementation(MemoryListingRepo.prototype.listMine.bind(repo));
    await start(repo);
    expect(await screen.findByText("Couldn't load your listings. Check your connection.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('You have no listings yet.')).toBeTruthy();
    expect(screen.queryByText("Couldn't load your listings. Check your connection.")).toBeNull();
  });

  it('asks before throwing away unsaved changes, from Cancel, Back to deals and Sign out', async () => {
    await start();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fireEvent.changeText(screen.getByLabelText('Business name'), 'Half typed');
    for (const leave of ['Cancel', 'Back to deals', 'Sign out']) {
      await fireEvent.press(screen.getByRole('button', { name: leave }));
      expect(screen.getByText('You have unsaved changes. Leave without saving them?')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Keep editing' }));
      expect(screen.getByLabelText('Business name').props.value).toBe('Half typed');
    }
    expect(mockBack).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByText('You have no listings yet.')).toBeTruthy();
  });

  it('leaves straight away when nothing was changed', async () => {
    await start();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('You have no listings yet.')).toBeTruthy();
    expect(screen.queryByText('You have unsaved changes. Leave without saving them?')).toBeNull();
  });

  it('a draft can be published from its edit screen', async () => {
    await start();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    await fireEvent.press(screen.getByRole('button', { name: 'Save draft' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save and publish' }));
    expect(await screen.findByText('Live')).toBeTruthy();
  });

  it('number keypads get a Done button that closes the keyboard', async () => {
    const { Keyboard } = require('react-native');
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await start();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    for (const label of ['Phone', 'ZIP code', 'Minimum age']) {
      expect(screen.getByLabelText(label).props.inputAccessoryViewID).toBe('numbers-done');
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(dismiss).toHaveBeenCalled();
  });
});

describe('Listing photos in the app', () => {
  const startForm = async (repo = new MemoryListingRepo()) => {
    await mount(new SupabaseBusinessAuth(fakeSupabase().client), repo);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a listing' }));
    await fillHandyman();
    return repo;
  };

  it('a business adds up to 3 photos, and they go live with the deal', async () => {
    const repo = await startForm();
    expect(screen.getByText('Photos (optional, up to 3)')).toBeTruthy();
    for (let n = 1; n <= 3; n++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Add a photo' }));
      expect(await screen.findByLabelText(`Photo ${n}`)).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: 'Add a photo' })).toBeNull();
    expect(screen.getByText('You have added 3 photos, the most allowed.')).toBeTruthy();
    expect(screen.getByLabelText('Photo 1').props.source).toEqual({ uri: `https://photos.test/${photoStore.paths()[0]}` });
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await screen.findByText('Live');
    const [l] = await repo.liveListings();
    expect(l.photos).toHaveLength(3);
    expect(l.photos.every((p) => p.startsWith('owner-1/'))).toBe(true);
  });

  it('removing a photo takes it off the deal and deletes the file after saving', async () => {
    const repo = await startForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Add a photo' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Add a photo' }));
    await screen.findByLabelText('Photo 2');
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    const [first, second] = (await repo.liveListings())[0].photos;
    await fireEvent.press(screen.getByRole('button', { name: 'Remove photo 1' }));
    expect(photoStore.paths()).toContain(first); // kept until the change is saved
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Live');
    expect((await repo.liveListings())[0].photos).toEqual([second]);
    expect(photoStore.paths()).toEqual([second]);
  });

  it('closing the photo picker without choosing changes nothing', async () => {
    await startForm();
    mockPick.mockResolvedValueOnce(null);
    await fireEvent.press(screen.getByRole('button', { name: 'Add a photo' }));
    expect(screen.queryByLabelText('Photo 1')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a failed upload says so and adds nothing', async () => {
    await startForm();
    jest.spyOn(photoStore, 'upload').mockRejectedValueOnce(new Error('offline'));
    await fireEvent.press(screen.getByRole('button', { name: 'Add a photo' }));
    expect(await screen.findByText("Couldn't add the photo. Check your connection and try again.")).toBeTruthy();
    expect(screen.queryByLabelText('Photo 1')).toBeNull();
  });
});

describe('Deleting a business account (Google Play requires it)', () => {
  it('asks Supabase to delete the account, then signs out on this phone', async () => {
    const { client, auth } = fakeSupabase({ user: { id: 'owner-1', email: 'o@b.test' } });
    const invoke = jest.fn().mockResolvedValue({ data: { deleted: true }, error: null });
    (client as unknown as { functions: unknown }).functions = { invoke };
    const a = new SupabaseBusinessAuth(client);
    await a.deleteAccount();
    expect(invoke).toHaveBeenCalledWith('delete-account', { method: 'POST' });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('a failed delete is a plain-language error and keeps the business signed in', async () => {
    const { client, auth } = fakeSupabase({ user: { id: 'owner-1', email: 'o@b.test' } });
    (client as unknown as { functions: unknown }).functions = { invoke: jest.fn().mockResolvedValue({ data: null, error: { message: 'boom' } }) };
    const a = new SupabaseBusinessAuth(client);
    await expect(a.deleteAccount()).rejects.toThrow(BusinessAuthError);
    await expect(a.deleteAccount()).rejects.toThrow(/Couldn't delete your account/);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it('the business confirms first, and can change their mind', async () => {
    const { client } = fakeSupabase();
    const a = new SupabaseBusinessAuth(client);
    a.deleteAccount = jest.fn().mockResolvedValue(undefined);
    await mount(a);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete my account' }));
    expect(screen.getByText(/This removes your sign-in, all your listings and their photos/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep my account' }));
    expect(a.deleteAccount).not.toHaveBeenCalled();
    expect(screen.queryByText(/This removes your sign-in/)).toBeNull();
  });

  it('confirming deletes the account and says so', async () => {
    const { client, auth } = fakeSupabase();
    const a = new SupabaseBusinessAuth(client);
    a.deleteAccount = jest.fn(async () => { auth.emit('SIGNED_OUT', null); });
    await mount(a);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete my account' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete everything' }));
    expect(a.deleteAccount).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Your account and listings have been deleted.')).toBeTruthy();
  });

  it('if deleting fails, the business is told and stays signed in', async () => {
    const { client } = fakeSupabase();
    const a = new SupabaseBusinessAuth(client);
    a.deleteAccount = jest.fn().mockRejectedValue(new BusinessAuthError("Couldn't delete your account. Check your connection and try again."));
    await mount(a);
    await signIn();
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete my account' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete everything' }));
    expect(await screen.findByText("Couldn't delete your account. Check your connection and try again.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete my account' })).toBeTruthy();
  });
});
