import { useEffect, useState } from 'react';
import type { ListingRepo } from '../../shared/listings/repo';
import type { BusinessListing } from '../../shared/listings/types';
import type { PortalAuth } from './auth';
import { ListingForm } from './screens/ListingForm';
import { MyListings } from './screens/MyListings';
import { SignIn } from './screens/SignIn';

type View = { name: 'list' } | { name: 'form'; editing: BusinessListing | null };

const SAMPLE_NOTICE = 'Sample data: this is a test version. Listings here are fictional and only visible to testers.';

export function App({ repo, auth, notice = SAMPLE_NOTICE }: { repo: ListingRepo; auth: PortalAuth; notice?: string }) {
  const [user, setUser] = useState(auth.current());
  const [view, setView] = useState<View>({ name: 'list' });
  useEffect(() => auth.onChange(() => { setUser(auth.current()); setView({ name: 'list' }); }), [auth]);

  return (
    <div className="page">
      <header className="top">
        <div className="wordmark">
          <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true">
            <circle cx="17" cy="17" r="15" fill="none" stroke="#AE7B36" strokeWidth="1.6" />
            <path d="M17 5.5 L20 17 L17 28.5 L14 17 Z" fill="#AE7B36" />
            <path d="M17 5.5 L20 17 L14 17 Z" fill="#142B3A" />
          </svg>
          <span>Waypoint for Businesses</span>
        </div>
        {user && (
          <button className="link" onClick={async () => { await auth.signOut(); setUser(null); setView({ name: 'list' }); }}>
            Sign out
          </button>
        )}
      </header>
      <p className="sample">{notice}</p>
      {!user && <SignIn onSignIn={(email) => auth.signIn(email)} />}
      {user && view.name === 'list' && (
        <MyListings repo={repo} ownerId={user.ownerId} onAdd={() => setView({ name: 'form', editing: null })} onEdit={(l) => setView({ name: 'form', editing: l })} />
      )}
      {user && view.name === 'form' && (
        <ListingForm repo={repo} ownerId={user.ownerId} editing={view.editing} onDone={() => setView({ name: 'list' })} />
      )}
    </div>
  );
}
