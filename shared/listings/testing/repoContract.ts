import type { ListingRepo } from '../repo';
import { NotOwnerError } from '../repo';
import type { ListingInput } from '../types';

export const sampleInput: ListingInput = {
  name: 'Sample Handyman Service', phone: '(301) 555-0188', street: '12 Sample Ct', city: 'Rockville', state: 'MD', zip: '20850',
  kind: 'service_area', category: 'Home repair', product: 'Small home repairs', savings: '15% off labor', minAge: 62,
  when: 'Weekdays', howToClaim: 'Mention Waypoint when you book.', servedZips: ['20850', '20877'], photos: [],
};

/** Shared behavior every ListingRepo must have (memory, HTTP, Supabase). */
export function runRepoContract(name: string, makeRepo: () => Promise<ListingRepo>) {
  describe(`ListingRepo contract: ${name}`, () => {
    let repo: ListingRepo;
    beforeEach(async () => { repo = await makeRepo(); });
    const liveIds = async () => (await repo.liveListings()).map((l) => l.id);

    it('creates drafts, publishes valid listings', async () => {
      const d = await repo.create('owner-a', sampleInput);
      expect(d.status).toBe('draft');
      expect(await liveIds()).not.toContain(d.id);
      const p = await repo.publish('owner-a', d.id);
      expect(p.status).toBe('live');
      expect(await liveIds()).toContain(d.id);
    });

    it('blocks a listing that fails a check and says why', async () => {
      const d = await repo.create('owner-a', { ...sampleInput, street: 'PO Box 9' });
      const p = await repo.publish('owner-a', d.id);
      expect(p.status).toBe('blocked');
      expect(p.checks.find((c) => !c.ok)?.message).toBe('Use a street address, not a P.O. box.');
      expect(await liveIds()).not.toContain(d.id);
    });

    it('refuses changes from another business', async () => {
      const d = await repo.create('owner-a', sampleInput);
      await repo.publish('owner-a', d.id);
      await expect(repo.update('owner-b', d.id, { ...sampleInput, savings: '99% off' })).rejects.toBeInstanceOf(NotOwnerError);
      await expect(repo.pause('owner-b', d.id)).rejects.toBeInstanceOf(NotOwnerError);
      expect((await repo.liveListings()).find((l) => l.id === d.id)?.savings).toBe('15% off labor');
    });

    it('pause hides the deal; edits while paused keep it paused; resume shows it again', async () => {
      const d = await repo.create('owner-a', sampleInput);
      await repo.publish('owner-a', d.id);
      expect((await repo.pause('owner-a', d.id)).status).toBe('paused');
      expect(await liveIds()).not.toContain(d.id);
      expect((await repo.update('owner-a', d.id, { ...sampleInput, savings: '20% off labor' })).status).toBe('paused');
      expect(await liveIds()).not.toContain(d.id);
      expect((await repo.resume('owner-a', d.id)).status).toBe('live');
      expect((await repo.liveListings()).find((l) => l.id === d.id)?.savings).toBe('20% off labor');
    });

    it('an edit that fails a check takes a live deal down', async () => {
      const d = await repo.create('owner-a', sampleInput);
      await repo.publish('owner-a', d.id);
      expect((await repo.update('owner-a', d.id, { ...sampleInput, street: 'P.O. Box 4' })).status).toBe('blocked');
      expect(await liveIds()).not.toContain(d.id);
    });

    it('fixing a blocked listing re-checks it and puts it live', async () => {
      const d = await repo.create('owner-a', { ...sampleInput, street: 'PO Box 9' });
      expect((await repo.publish('owner-a', d.id)).status).toBe('blocked');
      expect((await repo.update('owner-a', d.id, sampleInput)).status).toBe('live');
      expect(await liveIds()).toContain(d.id);
    });

    it('ignores anything in an edit that is not a listing field', async () => {
      const mine = (await repo.create('owner-a', sampleInput)).ownerId;
      const d = await repo.create('owner-a', { ...sampleInput, street: 'PO Box 9', status: 'live', ownerId: 'owner-b', id: 'x' } as never);
      expect(d.status).toBe('draft');
      expect(d.ownerId).toBe(mine);
      expect(d.id).not.toBe('x');
      const u = await repo.update('owner-a', d.id, { ...sampleInput, street: 'PO Box 9', status: 'live', ownerId: 'owner-b', id: 'y', checks: [] } as never);
      expect(u.status).toBe('draft');
      expect(u.ownerId).toBe(mine);
      expect(u.id).toBe(d.id);
      expect(await liveIds()).not.toContain(d.id);
      expect((await repo.listMine('owner-b')).map((l) => l.id)).not.toContain(d.id);
    });

    it('shoppers never get private fields', async () => {
      const d = await repo.create('owner-a', sampleInput);
      await repo.publish('owner-a', d.id);
      const pub = (await repo.liveListings()).find((l) => l.id === d.id)! as unknown as Record<string, unknown>;
      expect(pub.ownerId).toBeUndefined();
      expect(pub.checks).toBeUndefined();
      expect(pub.street).toBeNull();
    });

    it('lists only my own listings', async () => {
      await repo.create('owner-a', sampleInput);
      await repo.create('owner-b', { ...sampleInput, name: 'Other' });
      expect((await repo.listMine('owner-a')).map((l) => l.name)).toEqual(['Sample Handyman Service']);
    });
  });
}
