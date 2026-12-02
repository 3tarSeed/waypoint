import React, { useState } from 'react';
import type { ListingRepo } from '../../../shared/listings/repo';
import { EMPTY_INPUT, FIELDS, KINDS, REQUIRED_NOTE, SAVE_FAILED, ZIPS_FIELD } from '../../../shared/listings/form';
import { INPUT_KEYS, servesZips, type BusinessListing, type ListingInput } from '../../../shared/listings/types';
import { parseZips } from '../../../shared/listings/zips';
import { PhotosField, type PortalPhotos } from './PhotosField';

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

export function ListingForm({ repo, ownerId, editing, onDone, photos }: {
  repo: ListingRepo; ownerId: string; editing: BusinessListing | null; onDone(): void; photos?: PortalPhotos;
}) {
  // Keep only the listing's own fields, so a save never echoes back a stale status, owner or id.
  const [f, setF] = useState<ListingInput>(() =>
    editing ? (Object.fromEntries(INPUT_KEYS.map((k) => [k, editing[k]])) as unknown as ListingInput) : EMPTY_INPUT);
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
      if (editing) {
        await repo.update(ownerId, editing.id, input());
        if (publish) await repo.publish(ownerId, editing.id);
      }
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
    // Files of removed photos are deleted only once the listing no longer points at them.
    const kept = input().photos;
    for (const p of editing?.photos ?? []) if (!kept.includes(p)) photos?.store.remove(p).catch(() => {});
    onDone();
  };

  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); submit(true); }}>
      <h1>{editing ? 'Edit listing' : 'New listing'}</h1>
      <p className="hint">{REQUIRED_NOTE}</p>
      {FIELDS.map((fd) => (
        <React.Fragment key={fd.key}>
          <Field
            id={fd.key} label={fd.label} hint={fd.hint}
            type={fd.keyboard === 'phone' ? 'tel' : fd.key === 'minAge' ? 'number' : 'text'}
            inputMode={fd.keyboard === 'number' ? 'numeric' : undefined}
            value={String(f[fd.key] ?? '')}
            onChange={fd.key === 'minAge' ? (v) => set('minAge')(Number(v)) : (v) => set(fd.key)(v as never)}
          />
          {fd.key === 'zip' && (
            <fieldset className="field">
              <legend className="required">How do customers get your service?</legend>
              {KINDS.map((k) => (
                <label key={k.value} className="choice">
                  <input type="radio" name="kind" checked={f.kind === k.value} onChange={() => set('kind')(k.value)} />
                  {k.label}
                </label>
              ))}
            </fieldset>
          )}
        </React.Fragment>
      ))}
      {servesZips(f.kind) && (
        <div className="field">
          <label htmlFor="zips" className="required">{ZIPS_FIELD.label}</label>
          <p className="hint" id="zips-hint">{ZIPS_FIELD.hint}</p>
          <textarea id="zips" rows={3} required aria-describedby="zips-hint" value={zipText} onChange={(e) => setZipText(e.target.value)} />
          {parsed.rejected.length > 0 && <p className="error">Not a ZIP code: {parsed.rejected.join(', ')}</p>}
        </div>
      )}
      {photos && (
        <PhotosField ownerId={ownerId} photos={f.photos} onChange={(next) => setF((x) => ({ ...x, photos: next }))} cfg={photos} disabled={saving} />
      )}
      {failed && <p className="error" role="alert">{SAVE_FAILED}</p>}
      <div className="row">
        {editing?.status === 'draft' ? (
          <>
            <button className="primary" type="submit" disabled={saving}>Save and publish</button>
            <button className="secondary" type="button" disabled={saving} onClick={() => submit(false)}>Save changes</button>
          </>
        ) : editing ? (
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
