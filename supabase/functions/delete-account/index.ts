// Deletes the signed-in person's Waypoint account and everything tied to it (Supabase Edge Function).
// Google Play requires apps that let people create accounts to let them delete them, in the app and on the web.
// Removes, in order: the business's listing photos (storage), its listings, then the sign-in itself, which also
// removes the deal reports made from it (deal_reports.user_id cascades). Only ever acts on the caller's own id,
// taken from their verified sign-in token, never from the request body.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const BUCKET = 'listing-photos';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function removePhotos(owner: string) {
  // A folder holds at most a few files per listing; page through anyway so nothing is left behind.
  for (;;) {
    const { data, error } = await admin.storage.from(BUCKET).list(owner, { limit: 100 });
    if (error) throw new Error(`list photos: ${error.message}`);
    if (!data || data.length === 0) return;
    const { error: rmError } = await admin.storage.from(BUCKET).remove(data.map((f) => `${owner}/${f.name}`));
    if (rmError) throw new Error(`remove photos: ${rmError.message}`);
    if (data.length < 100) return;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who, error: whoError } = await admin.auth.getUser(token);
  if (whoError || !who?.user) return json({ error: 'Please sign in again, then try once more.' }, 401);
  const id = who.user.id;

  try {
    await removePhotos(id);
    const { error: listingsError } = await admin.from('business_listings').delete().eq('owner_id', id);
    if (listingsError) throw new Error(`listings: ${listingsError.message}`);
    const { error: userError } = await admin.auth.admin.deleteUser(id);
    if (userError) throw new Error(`user: ${userError.message}`);
    return json({ deleted: true });
  } catch (e) {
    console.error('delete-account failed', id, e);
    return json({ error: "Couldn't finish deleting your account. Please try again in a few minutes." }, 500);
  }
});
