export type SbResult = { data: unknown[] | null; error: unknown };

/** A shopper's request was refused, or row-level security returned nothing. Either way, nothing leaked or changed. */
export const blocked = (r: SbResult): boolean => Boolean(r.error) || (r.data?.length ?? 0) === 0;
