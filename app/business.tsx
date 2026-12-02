import React, { useEffect, useMemo } from 'react';
import { SupabaseListingRepo } from '../shared/listings/supabaseRepo';
import { SupabaseBusinessAuth } from '../src/business/auth';
import { supabase } from '../src/lib/supabase';
import { BusinessHome } from '../src/screens/business/BusinessHome';

export default function BusinessRoute() {
  const auth = useMemo(() => new SupabaseBusinessAuth(supabase), []);
  const repo = useMemo(() => new SupabaseListingRepo(supabase), []);
  useEffect(() => () => auth.dispose(), [auth]);
  return <BusinessHome auth={auth} repo={repo} />;
}
