import type { Catalog } from '../domain/catalog';
import type { Store } from '../domain/types';

export type Centre = { lat: number; lng: number };
/** Where the shopper is looking from: a ZIP code, or the phone's own (rounded) location. */
export type Place = { kind: 'zip'; zip: string } | { kind: 'here'; lat: number; lng: number };
/**
 * What the app knows about the shopper's area: the point distances are measured from (null when a ZIP doesn't
 * exist), the ZIP code for that place (the nearest one for "here"; null far from any), and chain stores near it.
 */
export type Area = { centre: Centre | null; zip: string | null; stores: Store[] };

export interface NearbySource {
  load(place: Place, miles: number, brandIds: string[]): Promise<Area>;
  /** The chains that have a store list (once per launch). */
  chainsWithStores?(): Promise<string[]>;
}

/** Store data arrives as the chain writes it ("BETHESDA", "Rockville"); show every city the same way. */
export function cityName(c: string): string {
  if (c !== c.toUpperCase()) return c.trim();
  return c.trim().toLowerCase().replace(/(^|[\s\-'.])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
    // "MCLEAN" → "McLean", "MCKINNEY" → "McKinney"
    .replace(/\bMc([a-z])/g, (_, b: string) => `Mc${b.toUpperCase()}`);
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
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>;
};

/** Every US ZIP centre and the chains' stores, from Supabase (all readable without signing in). */
export class SupabaseNearby implements NearbySource {
  constructor(private sb: Client) {}
  async load(place: Place, miles: number, brandIds: string[]): Promise<Area> {
    let centre: Centre | null;
    let zip: string | null;
    if (place.kind === 'zip') {
      const c = await this.sb.from('zip_centroids').select('lat, lng').eq('zip', place.zip).maybeSingle();
      if (c.error) throw c.error;
      centre = c.data;
      zip = c.data ? place.zip : null;
    } else {
      const z = await this.sb.rpc('nearest_zip', { p_lat: place.lat, p_lng: place.lng });
      if (z.error) throw z.error;
      zip = (z.data as string | null) ?? null;
      centre = zip ? { lat: place.lat, lng: place.lng } : null;
    }
    if (!centre || brandIds.length === 0) return { centre, zip, stores: [] };
    const s = await this.sb.rpc('stores_near_point', { p_lat: centre.lat, p_lng: centre.lng, p_miles: miles, p_brands: brandIds });
    if (s.error) throw s.error;
    return { centre, zip, stores: ((s.data as StoreRow[] | null) ?? []).map(rowToStore) };
  }
  async chainsWithStores(): Promise<string[]> {
    const r = await this.sb.rpc('chains_with_stores', {});
    if (r.error) throw r.error;
    return ((r.data as (string | { chains_with_stores: string })[] | null) ?? []).map((x) => (typeof x === 'string' ? x : x.chains_with_stores));
  }
}

const milesBetween = (a: Centre, b: Centre) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
};

/** Tests and the walkthrough: ZIP centres and stores come from the catalog itself. */
export class CatalogNearby implements NearbySource {
  constructor(private catalog: Catalog) {}
  async load(place: Place): Promise<Area> {
    if (place.kind === 'zip') {
      const centre = this.catalog.zipCentroids[place.zip] ?? null;
      return { centre, zip: centre ? place.zip : null, stores: [] };
    }
    const here = { lat: place.lat, lng: place.lng };
    const nearest = Object.entries(this.catalog.zipCentroids)
      .map(([zip, c]) => ({ zip, d: milesBetween(here, c) }))
      .filter((z) => z.d <= 25)
      .sort((a, b) => a.d - b.d)[0];
    return { centre: nearest ? here : null, zip: nearest?.zip ?? null, stores: [] };
  }
}
