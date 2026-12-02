import { useState } from 'react';
import { MAX_PHOTOS } from '../../../shared/listings/types';
import type { PhotoStore } from '../../../shared/listings/photos';

export type PortalPhotos = { store: PhotoStore; shrink(file: File): Promise<Blob>; url(path: string): string };

const LONGEST_SIDE = 1600;

/** Shrink a chosen picture to at most 1600 px on its longest side and save it as JPEG, so it loads fast for shoppers. */
export async function shrinkInBrowser(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the photo.'))), 'image/jpeg', 0.7));
}

/** Optional listing photos: add or remove, up to MAX_PHOTOS. Changes take effect when the listing is saved. */
export function PhotosField({ ownerId, photos, onChange, cfg, disabled }: {
  ownerId: string; photos: string[]; onChange(next: string[]): void; cfg: PortalPhotos; disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      onChange([...photos, await cfg.store.upload(ownerId, await cfg.shrink(file))]);
    } catch {
      setError("Couldn't add the photo. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field">
      <p className="label">Photos (optional, up to {MAX_PHOTOS})</p>
      <p className="hint">For example your storefront, your products or your team. Photos show on your deal as soon as you save.</p>
      {photos.map((p, i) => (
        <div key={p} className="photo-row">
          <img src={cfg.url(p)} alt={`Photo ${i + 1}`} className="thumb" />
          <button type="button" className="secondary" aria-label={`Remove photo ${i + 1}`} disabled={disabled || busy}
            onClick={() => onChange(photos.filter((x) => x !== p))}>Remove</button>
        </div>
      ))}
      {photos.length < MAX_PHOTOS ? (
        <label className="secondary file-button">
          {busy ? 'Adding photo…' : 'Add a photo'}
          <input type="file" accept="image/*" aria-label="Add a photo" disabled={disabled || busy}
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; add(f); }} />
        </label>
      ) : (
        <p>You have added {MAX_PHOTOS} photos, the most allowed.</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
