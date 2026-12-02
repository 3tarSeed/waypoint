import 'expo-sqlite/localStorage/install';
import { AppState } from 'react-native';
import { createClient, processLock } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../../shared/listings/supabaseConfig';

/**
 * The app's Supabase client, used for business sign-in and the business's own listings (shoppers read through
 * PublicListingsRest). Sessions persist on the device via expo-sqlite's localStorage, as in Expo's Supabase guide.
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, lock: processLock },
});

/**
 * A separate client for shoppers' reports. Each phone signs in anonymously here (a hidden id, no account), kept
 * apart from business sign-in so a shopper is never mistaken for a signed-in business, and vice versa.
 */
export const shopperSupabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage, storageKey: 'waypoint-shopper-auth', autoRefreshToken: true, persistSession: true,
    detectSessionInUrl: false, lock: processLock,
  },
});

// Refresh sessions only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  for (const c of [supabase, shopperSupabase]) {
    if (state === 'active') c.auth.startAutoRefresh();
    else c.auth.stopAutoRefresh();
  }
});
