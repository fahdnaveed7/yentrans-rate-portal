import { createClient } from "@supabase/supabase-js";

/**
 * Standalone Yentrans rate portal — connects ONLY to the dedicated
 * `yentrans-rates` Supabase project. Not linked to any other app.
 * Read-only data, exposed via publishable key + RLS (select only).
 */
export const SUPABASE_URL = "https://jbefdxpzkeljbcirrltg.supabase.co";
export const SUPABASE_KEY = "sb_publishable_UuhsQ58jV0md1GeIdLQ5GQ_8sFZ4v_U";

export const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
