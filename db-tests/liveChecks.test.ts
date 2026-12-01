import { describe, expect, it } from 'vitest';
import { blocked } from './liveChecks';

describe('judging a live Supabase response', () => {
  it('counts an error as blocked', () => expect(blocked({ data: null, error: { message: 'permission denied for view public_listings', code: '42501' } })).toBe(true));
  it('counts zero rows as blocked (row-level security hides them)', () => expect(blocked({ data: [], error: null })).toBe(true));
  it('counts visible rows as NOT blocked', () => expect(blocked({ data: [{ id: 'x' }], error: null })).toBe(false));
  it('a network failure is NOT proof of anything', () =>
    expect(blocked({ data: null, error: { message: 'TypeError: fetch failed', code: '' } })).toBe(false));
});
