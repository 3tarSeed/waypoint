import { useState } from 'react';

export function SignIn({ onSignIn }: { onSignIn: (email: string) => void }) {
  const [email, setEmail] = useState('');
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (email.includes('@')) onSignIn(email); }}>
      <h1>List your senior discount</h1>
      <p>Free for businesses. Shoppers 50 and older in the ZIP codes you serve will see your deal in the Waypoint app.</p>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="primary" type="submit">Continue</button>
    </form>
  );
}
