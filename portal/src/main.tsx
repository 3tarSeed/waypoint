import { createClient } from '@supabase/supabase-js';
import { createRoot } from 'react-dom/client';
import { HttpListingRepo } from '../../shared/listings/httpRepo';
import { MemoryListingRepo } from '../../shared/listings/memoryRepo';
import { SupabasePhotoStore, photoUrl } from '../../shared/listings/photos';
import { SupabaseListingRepo } from '../../shared/listings/supabaseRepo';
import { App } from './App';
import { DemoAuth, SupabaseAuth } from './auth';
import { shrinkInBrowser } from './screens/PhotosField';
import './theme.css';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const root = createRoot(document.getElementById('root')!);

if (url && key) {
  // Real businesses: Supabase stores listings; sign-in is an emailed link back to this page.
  const sb = createClient(url, key);
  root.render(
    <App
      repo={new SupabaseListingRepo(sb)}
      auth={new SupabaseAuth(sb, window.location.origin + window.location.pathname)}
      photos={{ store: new SupabasePhotoStore(sb), shrink: shrinkInBrowser, url: (p) => photoUrl(url, p) }}
      notice="Early version. Your listing appears in the Waypoint test app for shoppers in the ZIP codes you serve."
    />,
  );
} else {
  // Walkthrough: the demo memory API on the same computer (port 8787), or this tab only.
  const api = `${window.location.protocol}//${window.location.hostname}:8787`;
  const repo = import.meta.env.VITE_MEMORY_ONLY ? new MemoryListingRepo() : new HttpListingRepo(api);
  root.render(<App repo={repo} auth={new DemoAuth()} />);
}
