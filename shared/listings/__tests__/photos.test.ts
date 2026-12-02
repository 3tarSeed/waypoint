import { MemoryPhotoStore, SupabasePhotoStore, newPhotoPath, photoUrl } from '../photos';
import { validateListing } from '../validate';
import { SAMPLE_BAKERY } from '../sampleBusinesses';

describe('Listing photos (shared)', () => {
  it('builds the public address of a stored photo', () => {
    expect(photoUrl('https://x.supabase.co', 'owner-1/abc.jpg')).toBe('https://x.supabase.co/storage/v1/object/public/listing-photos/owner-1/abc.jpg');
  });

  it("names a new photo inside the business's own folder, differently every time", () => {
    const a = newPhotoPath('owner-1'); const b = newPhotoPath('owner-1');
    expect(a).toMatch(/^owner-1\/[A-Za-z0-9_-]+\.jpg$/);
    expect(a).not.toBe(b);
  });

  it('refuses a fourth photo before saving', () => {
    expect(validateListing({ ...SAMPLE_BAKERY, photos: ['o/1.jpg', 'o/2.jpg', 'o/3.jpg', 'o/4.jpg'] })).toContain('You can add up to 3 photos.');
    expect(validateListing({ ...SAMPLE_BAKERY, photos: ['o/1.jpg', 'o/2.jpg', 'o/3.jpg'] })).toEqual([]);
  });

  it('the Supabase store uploads a JPEG into the bucket without overwriting, and can remove it', async () => {
    const upload = jest.fn().mockResolvedValue({ data: { path: 'p' }, error: null });
    const remove = jest.fn().mockResolvedValue({ data: [], error: null });
    const from = jest.fn(() => ({ upload, remove }));
    const store = new SupabasePhotoStore({ storage: { from } } as never);
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const path = await store.upload('owner-1', bytes);
    expect(from).toHaveBeenCalledWith('listing-photos');
    expect(upload).toHaveBeenCalledWith(path, bytes, { contentType: 'image/jpeg', upsert: false });
    await store.remove(path);
    expect(remove).toHaveBeenCalledWith([path]);
  });

  it('a failed upload says so', async () => {
    const from = () => ({ upload: jest.fn().mockResolvedValue({ data: null, error: { message: 'too big' } }) });
    await expect(new SupabasePhotoStore({ storage: { from } } as never).upload('o', new ArrayBuffer(1))).rejects.toThrow('too big');
  });

  it('the memory store keeps what was uploaded', async () => {
    const s = new MemoryPhotoStore();
    const p = await s.upload('o', new ArrayBuffer(1));
    expect(s.paths()).toEqual([p]);
    await s.remove(p);
    expect(s.paths()).toEqual([]);
  });
});
