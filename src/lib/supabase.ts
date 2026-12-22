import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { Problem } from "./types";

let supabase: SupabaseClient | null = null;

// Next.js 14 caches every server-side fetch GET by default. supabase-js uses fetch
// under the hood, so without this the app serves stale profile/saved/building data
// (e.g. a profile created after a first empty read keeps coming back as null).
const noStoreFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, cache: "no-store" });

export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  if (!supabase) {
    supabase = createClient(url, key, { global: { fetch: noStoreFetch } });
  }
  return supabase;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

// The feed only needs card fields. The heavy text columns (raw_post, context,
// tried_before, gap_analysis) are loaded on the detail page via fetchProblemById.
// Downloading them for every card made each feed load transfer ~2 MB from Supabase.
const LIST_COLUMNS =
  "id, headline, description, domain, difficulty, builders_count, builders_started_pct, source, source_url, time_estimate, tags, opportunity_score, created_at";

// How many of the newest problems we sample from before shuffling for variety.
const SAMPLE_POOL = 500;
const LIST_TTL_MS = 30_000;

let listCache: { at: number; limit: number; data: Problem[] } | null = null;
let listInFlight: Promise<Problem[]> | null = null;

/** Drop the cached feed so the next request sees new/updated problems immediately. */
export function invalidateProblemsCache(): void {
  listCache = null;
}

function shuffle<T>(items: T[]): T[] {
  const all = [...items];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

async function loadProblemList(limit: number): Promise<Problem[]> {
  const client = getSupabase();
  if (!client) return [];

  let { data, error } = await client
    .from("problems")
    .select(LIST_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(SAMPLE_POOL);

  if (error) {
    // Older databases may lack a newer column — fall back to everything.
    const fallback = await client
      .from("problems")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(SAMPLE_POOL);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error("Supabase fetch error:", error);
    return [];
  }

  // Card-only rows: the omitted text fields are filled so the Problem shape holds.
  const rows = ((data ?? []) as unknown as Partial<Problem>[]).map(
    (p) => ({ context: "", tried_before: "", raw_post: "", ...p }) as Problem
  );
  return shuffle(rows).slice(0, limit);
}

export async function fetchProblems(limit = 200): Promise<Problem[]> {
  const now = Date.now();
  if (listCache && listCache.limit === limit && now - listCache.at < LIST_TTL_MS) {
    return listCache.data;
  }

  // Share one in-flight request between concurrent callers.
  if (!listInFlight) {
    listInFlight = loadProblemList(limit)
      .then((data) => {
        if (data.length > 0) listCache = { at: Date.now(), limit, data };
        return data;
      })
      .finally(() => {
        listInFlight = null;
      });
  }
  return listInFlight;
}

export async function fetchProblemById(id: string): Promise<Problem | null> {
  const client = getSupabase();
  if (!client) return null;

  const { data, error } = await client
    .from("problems")
    .select("*")
    .eq("id", id)
    .single();

  if (error) return null;
  return data as Problem;
}

const COLUMN_NOT_FOUND = /Could not find the '(\w+)' column/;

export async function insertProblem(
  problem: Omit<Problem, "id" | "created_at">
): Promise<{ problem: Problem | null; error: string | null }> {
  const client = getSupabase();
  if (!client) {
    return { problem: null, error: "Supabase client not configured" };
  }

  const { data, error } = await client
    .from("problems")
    .insert(problem)
    .select()
    .single();

  if (error) {
    // Graceful degradation: if new columns don't exist yet, retry without them.
    // Run the migration SQL in Supabase dashboard to unlock these fields.
    if (COLUMN_NOT_FOUND.test(error.message)) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { solution_exists_score: _score, gap_analysis: _gap, ...core } = problem;
      const { data: fallback, error: e2 } = await client
        .from("problems")
        .insert(core)
        .select()
        .single();
      if (e2) {
        console.error("Supabase insert error (fallback):", e2);
        return { problem: null, error: e2.message };
      }
      invalidateProblemsCache();
      return { problem: fallback as Problem, error: null };
    }

    console.error("Supabase insert error:", error);
    return { problem: null, error: error.message };
  }

  invalidateProblemsCache();
  return { problem: data as Problem, error: null };
}

export async function problemExistsByUrl(url: string): Promise<boolean> {
  const client = getSupabase();
  if (!client) return false;

  const { data } = await client
    .from("problems")
    .select("id")
    .eq("source_url", url)
    .maybeSingle();

  return Boolean(data);
}
