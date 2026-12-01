export type SbResult = { data: unknown[] | null; error: unknown };

/**
 * The database refused the request (an error carrying a Postgres/PostgREST code), or row-level security returned
 * nothing. A network failure has no code and proves nothing, so it is not counted as blocked.
 */
export const blocked = (r: SbResult): boolean => {
  if (r.error) return Boolean((r.error as { code?: string }).code);
  return (r.data?.length ?? 0) === 0;
};
