import React, { useEffect, useMemo } from 'react';
import { SupabasePhotoStore, photoUrl } from '../shared/listings/photos';
import { SUPABASE_URL } from '../shared/listings/supabaseConfig';
import { SupabaseListingRepo } from '../shared/listings/supabaseRepo';
import { SupabaseBusinessAuth } from '../src/business/auth';
import { pickPhoto } from '../src/business/pickPhoto';
import { supabase } from '../src/lib/supabase';
import { BusinessHome } from '../src/screens/business/BusinessHome';

const urlFor = (path: string) => photoUrl(SUPABASE_URL, path);

export default function BusinessRoute() {
  const auth = useMemo(() => new SupabaseBusinessAuth(supabase), []);
  const repo = useMemo(() => new SupabaseListingRepo(supabase), []);
  const photos = useMemo(() => new SupabasePhotoStore(supabase), []);
  useEffect(() => () => auth.dispose(), [auth]);
  return <BusinessHome auth={auth} repo={repo} photos={photos} pickPhoto={pickPhoto} photoUrl={urlFor} />;
}
