import { useCallback, useEffect, useState } from 'react';
import type { ListingRepo } from '../../../shared/listings/repo';
import type { BusinessListing } from '../../../shared/listings/types';
import { statusLine, whereLine } from '../../../shared/listings/form';

export function MyListings({ repo, ownerId, onAdd, onEdit }: { repo: ListingRepo; ownerId: string; onAdd(): void; onEdit(l: BusinessListing): void }) {
  const [rows, setRows] = useState<BusinessListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const load = useCallback(() => repo.listMine(ownerId).then(
    (mine) => { setRows(mine); setError(null); setLoadFailed(false); },
    () => { setError("Couldn't load your listings. Check your connection."); setLoadFailed(true); },
  ), [repo, ownerId]);
  useEffect(() => { load(); }, [load]);
  const act = async (fn: () => Promise<unknown>) => {
    try { await fn(); } catch { setError("Couldn't save. Check your connection and try again."); return; }
    await load();
  };

  return (
    <section>
      <h1>Your listings</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {loadFailed && <button className="secondary" onClick={() => load()}>Try again</button>}
      {rows && rows.length === 0 && <p>You have no listings yet.</p>}
      {rows?.map((l) => (
        <article key={l.id} className="card" data-testid={`listing-${l.id}`}>
          <h2>{l.name}</h2>
          <p className="savings">{l.savings}</p>
          <p className={`status status-${l.status}`}>{statusLine(l)}</p>
          <p className="muted">
            {whereLine(l)}
          </p>
          <div className="row">
            <button className="secondary" aria-label={`Edit ${l.name}`} onClick={() => onEdit(l)}>Edit</button>
            {l.status === 'live' && <button className="secondary" aria-label={`Pause ${l.name}`} onClick={() => act(() => repo.pause(ownerId, l.id))}>Pause</button>}
            {l.status === 'paused' && <button className="primary" aria-label={`Resume ${l.name}`} onClick={() => act(() => repo.resume(ownerId, l.id))}>Resume</button>}
            {(l.status === 'draft' || l.status === 'blocked') && <button className="primary" aria-label={`Publish ${l.name}`} onClick={() => act(() => repo.publish(ownerId, l.id))}>Publish</button>}
          </div>
        </article>
      ))}
      <button className="primary" onClick={onAdd}>Add a listing</button>
    </section>
  );
}
