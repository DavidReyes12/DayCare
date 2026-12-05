import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client: bypasses RLS and holds admin Auth calls.
 * Server-only by contract — never import it from a file with "use client".
 * Every caller must validate ownership, code and expiry before writing.
 */
export function createAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  }

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
