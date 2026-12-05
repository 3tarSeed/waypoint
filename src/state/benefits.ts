/**
 * State and local benefits for older residents (property-tax relief, park passes, licenses…), reviewed by Adam
 * before they show. Comes from Supabase's published_state_benefits(), which returns only rows marked published.
 */
export type StateBenefit = {
  id: string;
  state: string;
  /** A county or city when the benefit isn't statewide. */
  jurisdiction: string | null;
  category: string;
  /** exemption, credit, deferral, assessment_freeze, pass, discount… */
  type: string;
  program: string;
  minAge: number | null;
  /** owner_primary, owner_or_renter_primary, not_applicable */
  housing: string;
  benefit: string;
  restrictions: string;
  sourceUrl: string;
  checkedOn: string;
};

export interface BenefitsSource {
  forState(state: string): Promise<StateBenefit[]>;
}

type Row = {
  benefit_id: string; state_code: string; jurisdiction: string | null; category: string; benefit_type: string; program: string;
  min_age: number | null; housing_scope: string | null; benefit: string; restrictions: string | null; source_url: string; source_checked_on: string;
};

type Client = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };

export class SupabaseBenefits implements BenefitsSource {
  constructor(private sb: Client) {}
  async forState(state: string): Promise<StateBenefit[]> {
    const { data, error } = await this.sb.rpc('published_state_benefits', { p_state: state });
    if (error) throw new Error('benefits unavailable');
    return ((data as Row[] | null) ?? []).map((r) => ({
      id: r.benefit_id, state: r.state_code, jurisdiction: r.jurisdiction, category: r.category, type: r.benefit_type,
      program: r.program, minAge: r.min_age, housing: r.housing_scope ?? 'not_applicable', benefit: r.benefit,
      restrictions: r.restrictions ?? '', sourceUrl: r.source_url, checkedOn: String(r.source_checked_on),
    }));
  }
}

/** One plain line on what kind of help this is: a deferral and a freeze are not discounts. */
export function kindLine(type: string): string | null {
  if (type === 'deferral') return 'Postpones the tax. It must be paid back later, often when the home is sold.';
  if (type === 'exemption_or_deferral') return 'May lower the tax, or postpone it (postponed tax must be paid back later).';
  if (type === 'assessment_freeze') return 'Freezes your home’s taxable value, not the bill itself.';
  if (type === 'tax_growth_cap') return 'Limits how fast the tax bill can grow.';
  return null;
}

export function housingLine(h: string): string | null {
  if (h === 'owner_primary') return 'For homeowners, on their main home';
  if (h === 'owner_or_renter_primary') return 'For your main home, owned or rented';
  return null;
}
