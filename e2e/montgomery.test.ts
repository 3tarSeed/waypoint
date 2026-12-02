import { EMPTY_CATALOG } from '../src/domain/catalog';
import type { AddressInfo } from 'node:net';
import { HttpListingRepo } from '../shared/listings/httpRepo';
import { SAMPLE_BAKERY, SAMPLE_HANDYMAN } from '../shared/listings/sampleBusinesses';
import { startDemoServer } from '../demo-server/server';
import { businessRows } from '../src/domain/businessRows';
import { NOW } from '../src/data/sample';
import { MONTGOMERY_ZIPS } from '../shared/listings/zips';

describe('Montgomery County end to end (portal and app sharing the demo backend over HTTP)', () => {
  let close: () => Promise<void>;
  let business: HttpListingRepo;
  let shopper: HttpListingRepo;

  beforeAll(async () => {
    const server = await startDemoServer(0);
    close = server.close;
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    business = new HttpListingRepo(base);
    shopper = new HttpListingRepo(base);
  });
  afterAll(async () => close());

  const seen = async (zip: string) =>
    businessRows(await shopper.liveListings(), { catalog: { ...EMPTY_CATALOG, zipCentroids: MONTGOMERY_ZIPS }, zip, bracket: '65+', held: [], reports: [], now: NOW }).map((r) => ({
      name: r.brand.name, savings: r.offer.savings, servesArea: r.servesArea, miles: r.miles,
    }));

  it('runs the whole bakery and handyman flow', async () => {
    const bakery = await business.create('owner@sample-bakery.test', SAMPLE_BAKERY);
    const handy = await business.create('owner@sample-handyman.test', SAMPLE_HANDYMAN);
    expect((await business.publish('owner@sample-bakery.test', bakery.id)).status).toBe('live');
    expect((await business.publish('owner@sample-handyman.test', handy.id)).status).toBe('live');

    const inArea = await seen('20850');
    expect(inArea.find((r) => r.name === 'Sample Handyman Service')).toMatchObject({ servesArea: true, miles: null });
    expect(inArea.find((r) => r.name === 'Sample Bakery')?.miles).toBeGreaterThan(0);

    expect(await seen('21201')).toEqual([]);
    expect((await seen('20878')).map((r) => r.name)).not.toContain('Sample Handyman Service');

    await business.update('owner@sample-handyman.test', handy.id, { ...SAMPLE_HANDYMAN, savings: '20% off labor' });
    expect((await seen('20850')).find((r) => r.name === 'Sample Handyman Service')?.savings).toBe('20% off labor');

    await business.pause('owner@sample-bakery.test', bakery.id);
    expect((await seen('20850')).map((r) => r.name)).not.toContain('Sample Bakery');
    await business.resume('owner@sample-bakery.test', bakery.id);
    expect((await seen('20850')).map((r) => r.name)).toContain('Sample Bakery');

    await expect(business.pause('owner@other.test', bakery.id)).rejects.toThrow(/Only the business that owns/);
    const pub = (await shopper.liveListings()).find((l) => l.id === handy.id) as unknown as Record<string, unknown>;
    expect(pub.ownerId).toBeUndefined();
    expect(pub.street).toBeNull();
  });

  it('a request that tries to set status, owner or id directly changes none of them', async () => {
    const base = (business as unknown as { base: string }).base;
    const post = (path: string, owner: string, body: unknown) =>
      fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-owner': owner }, body: JSON.stringify(body) }).then((r) => r.json());
    const bad = { ...SAMPLE_HANDYMAN, street: 'PO Box 9', status: 'live', ownerId: 'someone-else', id: 'hijack' };
    const d = await post('/listings', 'owner@sneaky.test', bad);
    expect(d.status).toBe('draft');
    const u = await post(`/listings/${d.id}`, 'owner@sneaky.test', bad);
    expect(u).toMatchObject({ id: d.id, status: 'draft', ownerId: 'owner@sneaky.test' });
    expect((await shopper.liveListings()).map((l) => l.id)).not.toContain(d.id);
  });
});
