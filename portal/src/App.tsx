import { useEffect, useState } from 'react';
import type { ListingRepo } from '../../shared/listings/repo';
import type { BusinessListing } from '../../shared/listings/types';
import type { PortalAuth } from './auth';
import { ListingForm } from './screens/ListingForm';
import type { PortalPhotos } from './screens/PhotosField';
import { MyListings } from './screens/MyListings';
import { SignIn } from './screens/SignIn';
import { DeleteAccount, DeleteAccountIntro } from './screens/DeleteAccount';
import { Privacy, Terms } from './screens/Legal';

type View = { name: 'list' } | { name: 'form'; editing: BusinessListing | null };

/** A sign-in link that failed comes back as #error=…; read it once, then clear it from the address bar. */
function takeLinkError(): string | null {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (!hash.get('error')) return null;
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return 'That sign-in link has expired or was already used. Enter your email below and we will send a new one.';
}

const SAMPLE_NOTICE = 'Sample data: this is a test version. Listings here are fictional and only visible to testers.';

export function App({ repo, auth, notice = SAMPLE_NOTICE, photos, path = window.location.pathname }: {
  repo: ListingRepo; auth: PortalAuth; notice?: string; photos?: PortalPhotos; path?: string;
}) {
  const page = path.replace(/\/+$/, '') || '/';
  const [deleted, setDeleted] = useState(false);
  const [user, setUser] = useState(auth.current());
  const [view, setView] = useState<View>({ name: 'list' });
  const [linkError] = useState(takeLinkError);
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
      {page === '/privacy' && <Privacy />}
      {page === '/terms' && <Terms />}
      {page === '/delete-account' && (
        <>
          {deleted && <p className="notice" role="status">Your account and listings have been deleted.</p>}
          {!user && !deleted && <DeleteAccountIntro />}
          {!user && !deleted && <SignIn title="Sign in to delete your account" intro="We'll email you a sign-in link. Open it on this device, then come back to this page." onSignIn={(email) => auth.signIn(email)} />}
          {user && <DeleteAccount onDelete={async () => { await auth.deleteAccount(); setDeleted(true); setUser(null); }} />}
        </>
      )}
      {page !== '/privacy' && page !== '/terms' && page !== '/delete-account' && (
        <>
          <p className="sample">{notice}</p>
          {!user && linkError && <p className="error card" role="alert">{linkError}</p>}
          {!user && <SignIn onSignIn={(email) => auth.signIn(email)} />}
          {user && view.name === 'list' && (
            <MyListings repo={repo} ownerId={user.ownerId} onAdd={() => setView({ name: 'form', editing: null })} onEdit={(l) => setView({ name: 'form', editing: l })} />
          )}
          {user && view.name === 'form' && (
            <ListingForm repo={repo} ownerId={user.ownerId} editing={view.editing} photos={photos} onDone={() => setView({ name: 'list' })} />
          )}
        </>
      )}
      <footer className="foot">
        <a href="/privacy">Privacy policy</a>
        <a href="/terms">Terms of service</a>
        <a href="/delete-account">Delete your account</a>
      </footer>
    </div>
  );
}
