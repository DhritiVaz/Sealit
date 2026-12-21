import { createClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";

export async function getUserFromRequest(req: Request): Promise<User | null> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;

  const token = authHeader.slice(7);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Never serve a cached auth lookup (Next.js caches server fetch GETs by default).
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });

  // Retry once: a transient network blip talking to Supabase Auth would
  // otherwise surface to the user as a spurious 401.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { data, error } = await client.auth.getUser(token);
      if (data.user) return data.user;
      if (error && error.status && error.status < 500) return null;
    } catch {
      // network error — fall through and retry
    }
  }
  return null;
}
