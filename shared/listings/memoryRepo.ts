import { checkedStatus } from './lifecycle';
import { NotOwnerError, type ListingRepo } from './repo';
import { pickInput, toPublic, type BusinessListing, type ListingInput, type PublicListing } from './types';

export class MemoryListingRepo implements ListingRepo {
  private rows = new Map<string, BusinessListing>();
  private seq = 0;
  constructor(private now: () => string = () => new Date().toISOString()) {}

  private own(ownerId: string, id: string): BusinessListing {
    const l = this.rows.get(id);
    if (!l || l.ownerId !== ownerId) throw new NotOwnerError();
    return l;
  }
  private save(l: BusinessListing): BusinessListing {
    const saved = { ...l, updatedAt: this.now() };
    this.rows.set(l.id, saved);
    return { ...saved };
  }

  async create(ownerId: string, input: ListingInput) {
    this.seq += 1;
    return this.save({ ...pickInput(input), id: `biz-${this.seq}`, ownerId, status: 'draft', checks: [], updatedAt: '' });
  }
  async update(ownerId: string, id: string, input: ListingInput) {
    // Only listing fields can change; live and blocked listings are re-checked (a fix puts a blocked one live).
    const l = { ...this.own(ownerId, id), ...pickInput(input) };
    if (l.status === 'live' || l.status === 'blocked') Object.assign(l, checkedStatus(l));
    return this.save(l);
  }
  async publish(ownerId: string, id: string) {
    const l = this.own(ownerId, id);
    return this.save({ ...l, ...checkedStatus(l) });
  }
  async pause(ownerId: string, id: string) {
    const l = this.own(ownerId, id);
    return this.save(l.status === 'live' ? { ...l, status: 'paused' } : l);
  }
  async resume(ownerId: string, id: string) {
    const l = this.own(ownerId, id);
    return this.save(l.status === 'paused' ? { ...l, ...checkedStatus(l) } : l);
  }
  async listMine(ownerId: string) {
    return [...this.rows.values()].filter((l) => l.ownerId === ownerId).map((l) => ({ ...l }));
  }
  async liveListings(): Promise<PublicListing[]> {
    return [...this.rows.values()].filter((l) => l.status === 'live').map(toPublic);
  }
}
