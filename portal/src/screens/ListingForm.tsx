import React, { useState } from 'react';
import type { ListingRepo } from '../../../shared/listings/repo';
import { INPUT_KEYS, servesZips, type BusinessListing, type ListingInput, type ListingKind } from '../../../shared/listings/types';
import { parseZips } from '../../../shared/listings/zips';

const EMPTY: ListingInput = {
  name: '', phone: '', street: '', city: '', state: '', zip: '', kind: 'storefront', category: '', product: '', savings: '',
  minAge: 60, when: '', howToClaim: '', servedZips: [],
};
const KINDS: { value: ListingKind; label: string }[] = [
  { value: 'storefront', label: 'Customers come to us' },
  { value: 'service_area', label: 'We come to you' },
  { value: 'both', label: 'Both — customers come to us and we go to them' },
  { value: 'online', label: 'Online — customers order from our website or by phone' },
];

/** Every field is required and shows an example under its label (kept visible while typing, unlike a placeholder). */
function Field({ id, label, value, onChange, type = 'text', hint, inputMode }: {
  id: string; label: string; value: string; onChange(v: string): void; type?: string; hint: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  return (
    <div className="field">
      <label htmlFor={id} className="required">{label}</label>
      <p className="hint" id={`${id}-hint`}>{hint}</p>
      <input id={id} type={type} inputMode={inputMode} required aria-describedby={`${id}-hint`} value={value} onChange={(e) => onChange(e.target.value)} />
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
  const input = (): ListingInput => ({ ...f, servedZips: servesZips(f.kind) ? parsed.zips : [] });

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
      <p className="hint">Fields marked * are required.</p>
      <Field id="name" label="Business name" value={f.name} onChange={set('name')} hint='For example "Potomac Village Bakery".' />
      <Field id="phone" label="Phone" type="tel" value={f.phone} onChange={set('phone')} hint='For example "(301) 555-1234". Shoppers may call this number.' />
      <Field id="street" label="Street address" value={f.street} onChange={set('street')}
        hint={'For example "10120 River Rd". A real street address, not a P.O. box. Shoppers don\'t see it if you come to them or sell online.'} />
      <Field id="city" label="City" value={f.city} onChange={set('city')} hint='For example "Potomac".' />
      <Field id="state" label="State" value={f.state} onChange={set('state')} hint='For example "MD".' />
      <Field id="zip" label="ZIP code" value={f.zip} onChange={set('zip')} inputMode="numeric" hint='For example "20854".' />
      <fieldset className="field">
        <legend className="required">How do customers get your service?</legend>
        {KINDS.map((k) => (
          <label key={k.value} className="choice">
            <input type="radio" name="kind" checked={f.kind === k.value} onChange={() => set('kind')(k.value)} />
            {k.label}
          </label>
        ))}
      </fieldset>
      <Field id="category" label="Category" value={f.category} onChange={set('category')} hint='For example "Restaurant", "Home repair" or "Pharmacy".' />
      <Field id="product" label="Product or service" value={f.product} onChange={set('product')} hint='For example "Bread, pastries and coffee" or "Gutter cleaning".' />
      <Field id="savings" label="Senior discount" value={f.savings} onChange={set('savings')} hint='For example "10% off lunch" or "$15 off any service call".' />
      <Field id="minAge" label="Minimum age" type="number" inputMode="numeric" value={String(f.minAge)} onChange={(v) => set('minAge')(Number(v))}
        hint='For example "60". The youngest age that gets the discount, from 50 to 100.' />
      <Field id="when" label="Days and times the discount applies" value={f.when} onChange={set('when')}
        hint={'For example "Every day" or "Tuesdays, 11 am–2 pm". Shoppers see this on your deal.'} />
      <Field id="howToClaim" label="How to claim it" value={f.howToClaim} onChange={set('howToClaim')}
        hint={'For example "Show your ID at the register" or "Mention Waypoint when you book".'} />
      {servesZips(f.kind) && (
        <div className="field">
          <label htmlFor="zips" className="required">ZIP codes you serve</label>
          <p className="hint" id="zips-hint">For example "20850, 20852, 20854". Separate with commas or spaces. Up to 50.</p>
          <textarea id="zips" rows={3} required aria-describedby="zips-hint" value={zipText} onChange={(e) => setZipText(e.target.value)} />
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
