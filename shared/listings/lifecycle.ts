import { runAutoChecks } from './checks';
import type { BusinessListing } from './types';
import { validateListing } from './validate';

/** Run validation + checks; live if all pass, otherwise blocked with reasons. */
export function checkedStatus(l: BusinessListing): Pick<BusinessListing, 'status' | 'checks'> {
  const checks = runAutoChecks(l);
  const errors = validateListing(l);
  const fieldCheck = errors.length ? [{ check: 'content' as const, ok: false, message: errors[0] }] : [];
  const all = [...fieldCheck, ...checks];
  return { status: all.every((c) => c.ok) ? 'live' : 'blocked', checks: all };
}
