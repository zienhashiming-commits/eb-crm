// Reads the Supabase connection settings from environment variables.
// These are set in the .env.local file (on your computer) and in Vercel (live site).
//
// Supabase has used several names for the public key over time, so all of them are accepted.
// (Each name must be written out in full: Next.js only includes variables it can see by name.)
function readEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  return { url, key };
}

/** Which settings are missing (names only, never values). Empty when everything is set. */
export function missingSupabaseEnv() {
  const { url, key } = readEnv();
  const missing: string[] = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!key) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return missing;
}

export function getSupabaseEnv() {
  const { url, key } = readEnv();
  if (!url || !key) {
    throw new Error(
      `Supabase is not configured. Missing: ${missingSupabaseEnv().join(", ")} (see README, step 6).`,
    );
  }
  return { url, key };
}
