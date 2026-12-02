import type { Catalog } from '../domain/catalog';
import type { Store } from '../domain/types';

export type Centre = { lat: number; lng: number };
/** What the app knows about the shopper's area: the ZIP's centre (null for a ZIP that doesn't exist) and chain stores near it. */
export type Area = { centre: Centre | null; stores: Store[] };

export interface NearbySource {
  load(zip: string, miles: number, brandIds: string[]): Promise<Area>;
}

/** Store data arrives as the chain writes it ("BETHESDA", "Rockville"); show every city the same way. */
export function cityName(c: string): string {
  if (c !== c.toUpperCase()) return c.trim();
  return c.trim().toLowerCase().replace(/(^|[\s\-'.])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

type StoreRow = { id: string; brand_id: string; street: string | null; city: string | null; state: string | null; zip: string | null; lat: number; lng: number; phone: string | null };

export const rowToStore = (r: StoreRow): Store => ({
  id: r.id, brandId: r.brand_id, address: (r.street ?? '').trim(), city: cityName(r.city ?? ''), state: (r.state ?? '').trim().toUpperCase(),
  zip: r.zip ?? '', lat: r.lat, lng: r.lng, phone: usPhone(r.phone),
});

/** "+1 301-469-0550", "(301) 469-0550" … → "+13014690550"; anything else → '' (no Call button). */
function usPhone(p: string | null): string {
  const d = (p ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return /^\d{10}$/.test(d) ? `+1${d}` : '';
}

type Client = {
  from(t: string): { select(c: string): { eq(c: string, v: string): { maybeSingle(): PromiseLike<{ data: Centre | null; error: unknown }> } } };
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: StoreRow[] | null; error: unknown }>;
};

/** Every US ZIP centre and the chains' stores, from Supabase (both readable without signing in). */
export class SupabaseNearby implements NearbySource {
  constructor(private sb: Client) {}
  async load(zip: string, miles: number, brandIds: string[]): Promise<Area> {
    const c = await this.sb.from('zip_centroids').select('lat, lng').eq('zip', zip).maybeSingle();
    if (c.error) throw c.error;
    if (!c.data) return { centre: null, stores: [] };
    if (brandIds.length === 0) return { centre: c.data, stores: [] };
    const s = await this.sb.rpc('stores_near', { p_zip: zip, p_miles: miles, p_brands: brandIds });
    if (s.error) throw s.error;
    return { centre: c.data, stores: (s.data ?? []).map(rowToStore) };
  }
}

/** Tests and the walkthrough: ZIP centres and stores come from the catalog itself. */
export class CatalogNearby implements NearbySource {
  constructor(private catalog: Catalog) {}
  async load(zip: string): Promise<Area> {
    return { centre: this.catalog.zipCentroids[zip] ?? null, stores: [] };
  }
}
