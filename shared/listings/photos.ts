import type { SupabaseClient } from '@supabase/supabase-js';

/** Supabase Storage bucket for listing photos (public read; owners write only in their own folder). */
export const PHOTO_BUCKET = 'listing-photos';

/** Public web address of a stored photo. */
export const photoUrl = (supabaseUrl: string, path: string) => `${supabaseUrl}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;

const randomId = () =>
  Date.now().toString(36) + Array.from({ length: 12 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 36)]).join('');

/** A fresh file name in the business's own folder. Photos are always shrunk to JPEG before upload. */
export const newPhotoPath = (ownerId: string) => `${ownerId}/${randomId()}.jpg`;

export interface PhotoStore {
  /** Store JPEG bytes in the owner's folder; returns the storage path to keep on the listing. */
  upload(ownerId: string, jpeg: ArrayBuffer | Blob): Promise<string>;
  remove(path: string): Promise<void>;
}

export class SupabasePhotoStore implements PhotoStore {
  constructor(private sb: SupabaseClient) {}
  async upload(ownerId: string, jpeg: ArrayBuffer | Blob) {
    const path = newPhotoPath(ownerId);
    const { error } = await this.sb.storage.from(PHOTO_BUCKET).upload(path, jpeg, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error(error.message);
    return path;
  }
  async remove(path: string) {
    const { error } = await this.sb.storage.from(PHOTO_BUCKET).remove([path]);
    if (error) throw new Error(error.message);
  }
}

export class MemoryPhotoStore implements PhotoStore {
  private stored = new Set<string>();
  async upload(ownerId: string, _jpeg?: ArrayBuffer | Blob) { const p = newPhotoPath(ownerId); this.stored.add(p); return p; }
  async remove(path: string) { this.stored.delete(path); }
  paths() { return [...this.stored]; }
}
