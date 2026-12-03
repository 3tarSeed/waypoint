import { allRows, type DealContext, type DealRow } from './today';

/** Search everything visible from the shopper's place, including disputed stores and deals not usable today. */
export function searchDeals(query: string, ctx: DealContext): DealRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return allRows(ctx).filter((r) =>
    [r.brand.name, r.offer.savings, r.store?.city ?? '', ...(r.brand.keywords ?? [])].some((s) => s.toLowerCase().includes(q)),
  );
}
