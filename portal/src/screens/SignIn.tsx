import { useState } from 'react';

const TITLE = 'List a discount for older customers';
const INTRO = 'Free for businesses. Shoppers 50 and older in the ZIP codes you serve will see your deal in the Waypoint app.';

export function SignIn({ onSignIn, title = TITLE, intro = INTRO }: { onSignIn: (email: string) => Promise<void>; title?: string; intro?: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const submit = async () => {
    if (!email.includes('@')) return;
    setState('sending');
    try {
      await onSignIn(email);
      setState('sent');
    } catch {
      setState('failed');
    }
  };
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <h1>{title}</h1>
      <p>{intro}</p>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      {state === 'sent' && (
        <p className="notice" role="status">We emailed a sign-in link to {email.trim()}. Open it on this device to continue.</p>
      )}
      {state === 'failed' && <p className="error" role="alert">Couldn&apos;t send the sign-in email. Try again in a few minutes.</p>}
      <button className="primary" type="submit" disabled={state === 'sending'}>Continue</button>
    </form>
  );
}
