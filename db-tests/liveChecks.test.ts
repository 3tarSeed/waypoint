import { describe, expect, it } from 'vitest';
import { blocked } from './liveChecks';

describe('judging a live Supabase response', () => {
  it('counts an error as blocked', () => expect(blocked({ data: null, error: { message: 'permission denied' } })).toBe(true));
  it('counts zero rows as blocked (row-level security hides them)', () => expect(blocked({ data: [], error: null })).toBe(true));
  it('counts visible rows as NOT blocked', () => expect(blocked({ data: [{ id: 'x' }], error: null })).toBe(false));
});
