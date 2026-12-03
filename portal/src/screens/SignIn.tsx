import { useState } from 'react';

export function SignIn({ onSignIn }: { onSignIn: (email: string) => Promise<void> }) {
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
      <h1>List a discount for older customers</h1>
      <p>Free for businesses. Shoppers 50 and older in the ZIP codes you serve will see your deal in the Waypoint app.</p>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      {state === 'sent' && (
        <p className="notice" role="status">We emailed a sign-in link to {email.trim()}. Open it on this device to continue.</p>
      )}
      {state === 'failed' && <p className="error" role="alert">Couldn't send the sign-in email. Try again in a few minutes.</p>}
      <button className="primary" type="submit" disabled={state === 'sending'}>Continue</button>
    </form>
  );
}
