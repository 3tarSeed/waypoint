import { useState } from 'react';

/** gooddealahead.com/delete-account: Google Play requires a web page where people can delete an account made in the app. */
export function DeleteAccount({ onDelete }: { onDelete: () => Promise<void> }) {
  const [state, setState] = useState<'idle' | 'asking' | 'deleting' | 'failed'>('idle');
  const remove = async () => {
    setState('deleting');
    try { await onDelete(); } catch { setState('failed'); }
  };
  return (
    <section className="card">
      <h1>Delete your Waypoint account</h1>
      <p>This removes your sign-in, all your listings and their photos. Shoppers will no longer see your deals. This can&apos;t be undone.</p>
      {state === 'failed' && <p className="error" role="alert">Couldn&apos;t delete your account. Check your connection and try again in a few minutes.</p>}
      {(state === 'idle' || state === 'failed') && (
        <div className="row"><button className="secondary" onClick={() => setState('asking')}>Delete my account</button></div>
      )}
      {(state === 'asking' || state === 'deleting') && (
        <div className="card warn" role="group" aria-label="Confirm deleting your account">
          <p><strong>Delete your account and everything in it?</strong></p>
          <div className="row">
            <button className="primary" onClick={() => setState('idle')}>Keep my account</button>
            <button className="secondary" disabled={state === 'deleting'} onClick={remove}>Yes, delete everything</button>
          </div>
        </div>
      )}
    </section>
  );
}

export function DeleteAccountIntro() {
  return (
    <section className="card">
      <h1>Delete your Waypoint account</h1>
      <p>Businesses: sign in below with the email you use for Waypoint. You&apos;ll then be able to delete your sign-in, all your listings and their photos.</p>
      <p className="muted">Shoppers don&apos;t have an account. To remove your reports about deals, email adam@goudatech.com.</p>
    </section>
  );
}
