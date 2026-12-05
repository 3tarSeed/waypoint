import type { Catalog } from '../domain/catalog';
import { mapResearchOffers, type MappedResearch, type ResearchRow } from '../data/researchOffers';

type Client = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };

/** Adam's published research offers, as app deals. An error leaves the hand-checked catalog as it is. */
export async function loadResearchOffers(sb: Client): Promise<MappedResearch> {
  const { data, error } = await sb.rpc('published_merchant_offers', {});
  if (error) throw new Error('research offers unavailable');
  return mapResearchOffers((data as ResearchRow[] | null) ?? []);
}

/** The catalog plus research deals, skipping any id the catalog already has. */
export function withResearch(catalog: Catalog, r: MappedResearch): Catalog {
  const ids = new Set(catalog.offers.map((o) => o.id));
  const brandIds = new Set(catalog.brands.map((b) => b.id));
  return {
    ...catalog,
    brands: [...catalog.brands, ...r.brands.filter((b) => !brandIds.has(b.id))],
    offers: [...catalog.offers, ...r.offers.filter((o) => !ids.has(o.id))],
  };
}
