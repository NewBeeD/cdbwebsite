import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./env";

// Supabase client for Client Components. Only ever uses the public (publishable) key.
export function createSupabaseBrowserClient() {
  return createBrowserClient(supabaseUrl(), supabaseKey());
}
