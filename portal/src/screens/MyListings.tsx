import { useEffect, useState } from 'react';
import type { ListingRepo } from '../../../shared/listings/repo';
import type { BusinessListing } from '../../../shared/listings/types';

export function statusText(l: BusinessListing): string {
  if (l.status === 'live') return 'Live';
  if (l.status === 'paused') return 'Paused';
  if (l.status === 'draft') return 'Draft';
  return `Not live: ${l.checks.find((c) => !c.ok)?.message ?? 'a check did not pass.'}`;
}

export function MyListings({ repo, ownerId, onAdd, onEdit }: { repo: ListingRepo; ownerId: string; onAdd(): void; onEdit(l: BusinessListing): void }) {
  const [rows, setRows] = useState<BusinessListing[] | null>(null);
  const load = () => repo.listMine(ownerId).then(setRows);
  useEffect(() => { load(); }, [ownerId]);
  const act = async (fn: Promise<unknown>) => { await fn; await load(); };

  return (
    <section>
      <h1>Your listings</h1>
      {rows && rows.length === 0 && <p>You have no listings yet.</p>}
      {rows?.map((l) => (
        <article key={l.id} className="card" data-testid={`listing-${l.id}`}>
          <h2>{l.name}</h2>
          <p className="savings">{l.savings}</p>
          <p className={`status status-${l.status}`}>{statusText(l)}</p>
          <p className="muted">
            {l.kind === 'storefront' ? `At ${l.street}, ${l.city}` : `Serves ${l.servedZips.join(', ')}`}
          </p>
          <div className="row">
            <button className="secondary" onClick={() => onEdit(l)}>Edit</button>
            {l.status === 'live' && <button className="secondary" onClick={() => act(repo.pause(ownerId, l.id))}>Pause</button>}
            {l.status === 'paused' && <button className="primary" onClick={() => act(repo.resume(ownerId, l.id))}>Resume</button>}
            {(l.status === 'draft' || l.status === 'blocked') && <button className="primary" onClick={() => act(repo.publish(ownerId, l.id))}>Publish</button>}
          </div>
        </article>
      ))}
      <button className="primary" onClick={onAdd}>Add a listing</button>
    </section>
  );
}
