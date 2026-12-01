import { useState } from 'react';
import type { ListingRepo } from '../../../shared/listings/repo';
import { INPUT_KEYS, type BusinessListing, type ListingInput, type ListingKind } from '../../../shared/listings/types';
import { parseZips } from '../../../shared/listings/zips';

const EMPTY: ListingInput = {
  name: '', phone: '', street: '', city: '', state: '', zip: '', kind: 'storefront', category: '', product: '', savings: '',
  minAge: 60, when: '', howToClaim: '', servedZips: [],
};
const KINDS: { value: ListingKind; label: string }[] = [
  { value: 'storefront', label: 'Customers come to us' },
  { value: 'service_area', label: 'We come to you' },
  { value: 'both', label: 'Both' },
];

function Field({ id, label, value, onChange, type = 'text', hint }: { id: string; label: string; value: string; onChange(v: string): void; type?: string; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint">{hint}</p>}
      <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function ListingForm({ repo, ownerId, editing, onDone }: { repo: ListingRepo; ownerId: string; editing: BusinessListing | null; onDone(): void }) {
  // Keep only the listing's own fields, so a save never echoes back a stale status, owner or id.
  const [f, setF] = useState<ListingInput>(() =>
    editing ? (Object.fromEntries(INPUT_KEYS.map((k) => [k, editing[k]])) as unknown as ListingInput) : EMPTY);
  const [zipText, setZipText] = useState((editing?.servedZips ?? []).join(', '));
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const set = <K extends keyof ListingInput>(k: K) => (v: ListingInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const parsed = parseZips(zipText);
  const input = (): ListingInput => ({ ...f, servedZips: f.kind === 'storefront' ? [] : parsed.zips });

  const submit = async (publish: boolean) => {
    setSaving(true);
    setFailed(false);
    try {
      if (editing) await repo.update(ownerId, editing.id, input());
      else {
        const created = await repo.create(ownerId, input());
        if (publish) await repo.publish(ownerId, created.id);
      }
    } catch {
      setFailed(true);
      return;
    } finally {
      setSaving(false);
    }
    onDone();
  };

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); submit(true); }}>
      <h1>{editing ? 'Edit listing' : 'New listing'}</h1>
      <Field id="name" label="Business name" value={f.name} onChange={set('name')} />
      <Field id="phone" label="Phone" type="tel" value={f.phone} onChange={set('phone')} />
      <Field id="street" label="Street address" value={f.street} onChange={set('street')} hint="A real street address. Shoppers don't see it if you only come to them." />
      <Field id="city" label="City" value={f.city} onChange={set('city')} />
      <Field id="state" label="State" value={f.state} onChange={set('state')} />
      <Field id="zip" label="ZIP code" value={f.zip} onChange={set('zip')} />
      <fieldset className="field">
        <legend>How do customers get your service?</legend>
        {KINDS.map((k) => (
          <label key={k.value} className="choice">
            <input type="radio" name="kind" checked={f.kind === k.value} onChange={() => set('kind')(k.value)} />
            {k.label}
          </label>
        ))}
      </fieldset>
      <Field id="category" label="Category" value={f.category} onChange={set('category')} />
      <Field id="product" label="Product or service" value={f.product} onChange={set('product')} />
      <Field id="savings" label="Senior discount" value={f.savings} onChange={set('savings')} hint='For example "10% off lunch".' />
      <Field id="minAge" label="Minimum age" type="number" value={String(f.minAge)} onChange={(v) => set('minAge')(Number(v))} />
      <Field id="when" label="When it applies" value={f.when} onChange={set('when')} />
      <Field id="howToClaim" label="How to claim it" value={f.howToClaim} onChange={set('howToClaim')} />
      {f.kind !== 'storefront' && (
        <div className="field">
          <label htmlFor="zips">ZIP codes you serve</label>
          <p className="hint">Separate with commas or spaces. Up to 50.</p>
          <textarea id="zips" rows={3} value={zipText} onChange={(e) => setZipText(e.target.value)} />
          {parsed.rejected.length > 0 && <p className="error">Not a ZIP code: {parsed.rejected.join(', ')}</p>}
        </div>
      )}
      {failed && <p className="error" role="alert">Couldn't save. Check your connection and try again.</p>}
      <div className="row">
        {editing ? (
          <button className="primary" type="button" disabled={saving} onClick={() => submit(false)}>Save changes</button>
        ) : (
          <>
            <button className="primary" type="submit" disabled={saving}>Publish</button>
            <button className="secondary" type="button" disabled={saving} onClick={() => submit(false)}>Save draft</button>
          </>
        )}
        <button className="link" type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
