import React, { useMemo } from 'react';
import { shopperSupabase } from '../../src/lib/supabase';
import { HelpScreen } from '../../src/screens/HelpScreen';
import { SupabaseBenefits } from '../../src/state/benefits';

export default function HelpTab() {
  const benefits = useMemo(() => new SupabaseBenefits(shopperSupabase as never), []);
  return <HelpScreen benefits={benefits} />;
}
