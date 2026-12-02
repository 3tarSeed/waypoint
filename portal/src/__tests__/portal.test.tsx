import { vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryListingRepo } from '../../../shared/listings/memoryRepo';
import { App } from '../App';
import { DemoAuth } from '../auth';

function setup() {
  const repo = new MemoryListingRepo();
  const auth = new DemoAuth();
  render(<App repo={repo} auth={auth} />);
  return { repo, user: userEvent.setup() };
}

async function signIn(user: ReturnType<typeof userEvent.setup>, email = 'owner@sample-handyman.test') {
  await user.type(screen.getByLabelText('Email'), email);
  await user.click(screen.getByRole('button', { name: 'Continue' }));
}

async function fillHandyman(user: ReturnType<typeof userEvent.setup>, street = '12 Sample Ct') {
  await user.click(screen.getByRole('button', { name: 'Add a listing' }));
  const t = async (label: string, v: string) => { await user.clear(screen.getByLabelText(label)); await user.type(screen.getByLabelText(label), v); };
  await t('Business name', 'Sample Handyman Service');
  await t('Phone', '(301) 555-0188');
  await t('Street address', street);
  await t('City', 'Rockville');
  await t('State', 'MD');
  await t('ZIP code', '20850');
  await user.click(screen.getByLabelText('We come to you'));
  await t('Category', 'Home repair');
  await t('Product or service', 'Small home repairs');
  await t('Senior discount', '15% off labor');
  await t('Minimum age', '62');
  await t('Days and times the discount applies', 'Weekdays');
  await t('How to claim it', 'Mention Waypoint when you book.');
  await t('ZIP codes you serve', '20850, 20877');
}

describe('Business portal', () => {
  it('shows the sample-data notice and asks a business to sign in', async () => {
    setup();
    expect(screen.getByText(/Sample data/)).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('publishes a comes-to-you listing that goes live', async () => {
    const { repo, user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    const row = await screen.findByTestId(/^listing-/);
    expect(within(row).getByText('Sample Handyman Service')).toBeInTheDocument();
    expect(within(row).getByText('Live')).toBeInTheDocument();
    expect((await repo.liveListings()).map((l) => l.name)).toEqual(['Sample Handyman Service']);
  });

  it('explains why a listing is not live', async () => {
    const { user } = setup();
    await signIn(user);
    await fillHandyman(user, 'PO Box 9');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Not live: Use a street address, not a P.O. box.')).toBeInTheDocument();
  });

  it('pauses and resumes', async () => {
    const { repo, user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await user.click(await screen.findByRole('button', { name: 'Pause Sample Handyman Service' }));
    expect(await screen.findByText('Paused')).toBeInTheDocument();
    expect(await repo.liveListings()).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Resume Sample Handyman Service' }));
    expect(await screen.findByText('Live')).toBeInTheDocument();
  });

  it('edits a live listing and the change is what shoppers get', async () => {
    const { repo, user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await user.click(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    await user.clear(screen.getByLabelText('Senior discount'));
    await user.type(screen.getByLabelText('Senior discount'), '20% off labor');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Live')).toBeInTheDocument();
    expect((await repo.liveListings())[0].savings).toBe('20% off labor');
  });

  it('flags ZIP entries that are not ZIP codes', async () => {
    const { user } = setup();
    await signIn(user);
    await user.click(screen.getByRole('button', { name: 'Add a listing' }));
    await user.click(screen.getByLabelText('We come to you'));
    await user.type(screen.getByLabelText('ZIP codes you serve'), '20850 abc');
    expect(screen.getByText('Not a ZIP code: abc')).toBeInTheDocument();
  });

  it('a second business does not see the first business listings', async () => {
    const { user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    await signIn(user, 'owner@other.test');
    expect(screen.queryByText('Sample Handyman Service')).not.toBeInTheDocument();
    expect(screen.getByText('You have no listings yet.')).toBeInTheDocument();
  });

  it('a failed save says so and lets the business try again', async () => {
    const { repo, user } = setup();
    await signIn(user);
    await fillHandyman(user);
    const realCreate = repo.create.bind(repo);
    repo.create = vi.fn().mockRejectedValueOnce(new Error('network down')).mockImplementation(realCreate);
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save. Check your connection and try again.");
    const publish = screen.getByRole('button', { name: 'Publish' });
    expect(publish).toBeEnabled();
    await user.click(publish);
    expect(await screen.findByText('Live')).toBeInTheDocument();
  });

  it('an edit sends only the listing fields, never the status it was loaded with', async () => {
    const { repo, user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await user.click(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    const spy = vi.spyOn(repo, 'update');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Live');
    const sent = spy.mock.calls[0][2] as unknown as Record<string, unknown>;
    for (const k of ['id', 'ownerId', 'status', 'checks', 'updatedAt']) expect(sent).not.toHaveProperty(k);
    expect(sent.savings).toBe('15% off labor');
  });

  it('marks required fields and explains the asterisk', async () => {
    const { user } = setup();
    await signIn(user);
    await user.click(screen.getByRole('button', { name: 'Add a listing' }));
    expect(screen.getByText('Fields marked * are required.')).toBeInTheDocument();
    for (const label of ['Business name', 'Phone', 'Street address', 'City', 'State', 'ZIP code', 'Category', 'Product or service',
      'Senior discount', 'Minimum age', 'Days and times the discount applies', 'How to claim it']) {
      expect(screen.getByLabelText(label)).toBeRequired();
      expect(screen.getByText(label, { selector: 'label' })).toHaveClass('required');
    }
    await user.click(screen.getByLabelText('We come to you'));
    expect(screen.getByLabelText('ZIP codes you serve')).toBeRequired();
  });

  it('explains what the days-and-times field is for', async () => {
    const { user } = setup();
    await signIn(user);
    await user.click(screen.getByRole('button', { name: 'Add a listing' }));
    expect(screen.getByText(/For example "Every day" or "Tuesdays, 11 am–2 pm"/)).toBeInTheDocument();
  });

  it('an online business publishes without served ZIP codes', async () => {
    const { repo, user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByLabelText('Online — customers order from our website or by phone'));
    expect(screen.queryByLabelText('ZIP codes you serve')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Live')).toBeInTheDocument();
    const [l] = await repo.liveListings();
    expect(l.kind).toBe('online');
    expect(l.servedZips).toEqual([]);
    expect(l.street).toBeNull();
  });

  it('every field shows an example answer, tied to the field for screen readers', async () => {
    const { user } = setup();
    await signIn(user);
    await user.click(screen.getByRole('button', { name: 'Add a listing' }));
    await user.click(screen.getByLabelText('We come to you'));
    for (const label of ['Business name', 'Phone', 'Street address', 'City', 'State', 'ZIP code', 'Category', 'Product or service',
      'Senior discount', 'Minimum age', 'Days and times the discount applies', 'How to claim it', 'ZIP codes you serve']) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(/For example/);
    }
  });
});

describe('Portal and app ask the same questions', () => {
  it('uses the shared field names and examples, and names every choice', async () => {
    const { FIELDS, KINDS, ZIPS_FIELD, REQUIRED_NOTE } = await import('../../../shared/listings/form');
    const { user } = setup();
    await signIn(user);
    await user.click(screen.getByRole('button', { name: 'Add a listing' }));
    expect(screen.getByText(REQUIRED_NOTE)).toBeTruthy();
    for (const k of KINDS) expect(screen.getByRole('radio', { name: k.label })).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'We come to you' }));
    for (const f of [...FIELDS, ZIPS_FIELD]) {
      const input = screen.getByLabelText(f.label);
      expect(input.getAttribute('aria-describedby') && document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toBe(f.hint);
    }
  });

  it('a draft can be published from its edit screen', async () => {
    const { user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await user.click(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    await user.click(screen.getByRole('button', { name: 'Save and publish' }));
    expect(await screen.findByText('Live')).toBeTruthy();
  });
});

describe('Portal listings list', () => {
  it('offers Try again when the listings could not load', async () => {
    const { repo, user } = setup();
    const real = repo.listMine.bind(repo);
    repo.listMine = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementation(real);
    await signIn(user);
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load your listings. Check your connection.");
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('You have no listings yet.')).toBeInTheDocument();
  });

  it('says where an online listing applies and names each button after its listing', async () => {
    const { user } = setup();
    await signIn(user);
    await fillHandyman(user);
    await user.click(screen.getByLabelText('Online — customers order from our website or by phone'));
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Online, shown everywhere')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause Sample Handyman Service' })).toBeInTheDocument();
  });
});

describe('Listing photos on the website', () => {
  async function start() {
    const { MemoryPhotoStore } = await import('../../../shared/listings/photos');
    const repo = new MemoryListingRepo();
    const store = new MemoryPhotoStore();
    render(<App repo={repo} auth={new DemoAuth()} photos={{ store, shrink: async (f: File) => f, url: (p: string) => `https://photos.test/${p}` }} />);
    const user = userEvent.setup();
    await signIn(user);
    await fillHandyman(user);
    return { repo, store, user };
  }
  const file = (n: number) => new File([new Uint8Array([n])], `p${n}.jpg`, { type: 'image/jpeg' });

  it('a business adds up to 3 photos and they go live with the deal', async () => {
    const { repo, user } = await start();
    expect(screen.getByText('Photos (optional, up to 3)')).toBeInTheDocument();
    for (let n = 1; n <= 3; n++) {
      await user.upload(screen.getByLabelText('Add a photo'), file(n));
      expect(await screen.findByAltText(`Photo ${n}`)).toBeInTheDocument();
    }
    expect(screen.queryByLabelText('Add a photo')).toBeNull();
    expect(screen.getByText('You have added 3 photos, the most allowed.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await screen.findByText('Live');
    expect((await repo.liveListings())[0].photos).toHaveLength(3);
  });

  it('removing a photo deletes the file once the listing is saved', async () => {
    const { repo, store, user } = await start();
    await user.upload(screen.getByLabelText('Add a photo'), file(1));
    await user.upload(await screen.findByLabelText('Add a photo'), file(2));
    await screen.findByAltText('Photo 2');
    await user.click(screen.getByRole('button', { name: 'Publish' }));
    await user.click(await screen.findByRole('button', { name: 'Edit Sample Handyman Service' }));
    const [first, second] = (await repo.liveListings())[0].photos;
    await user.click(screen.getByRole('button', { name: 'Remove photo 1' }));
    expect(store.paths()).toContain(first);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Live');
    expect((await repo.liveListings())[0].photos).toEqual([second]);
    expect(store.paths()).toEqual([second]);
  });

  it('a failed upload says so', async () => {
    const { store, user } = await start();
    vi.spyOn(store, 'upload').mockRejectedValueOnce(new Error('offline'));
    await user.upload(screen.getByLabelText('Add a photo'), file(1));
    expect(await screen.findByText("Couldn't add the photo. Check your connection and try again.")).toBeInTheDocument();
    expect(screen.queryByAltText('Photo 1')).toBeNull();
  });
});
