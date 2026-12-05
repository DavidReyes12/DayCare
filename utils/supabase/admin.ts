import { createClient, type User } from "@supabase/supabase-js";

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

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * public.users intentionally has no email column (auth.users owns it), so the
 * only lookup by email is the Admin API, paginated until found.
 */
export async function findAuthUserByEmail(
  admin: AdminClient,
  email: string
): Promise<User | null> {
  const target = email.trim().toLowerCase();
  const perPage = 1000;

  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });

    if (error || !data.users.length) {
      return null;
    }

    const match = data.users.find(
      (user) => user.email?.toLowerCase() === target
    );

    if (match) {
      return match;
    }

    if (data.users.length < perPage) {
      return null;
    }
  }
}
