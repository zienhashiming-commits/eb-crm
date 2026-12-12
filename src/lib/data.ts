import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Team members who can own companies (admins and agents). */
export async function getAssignableUsers() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("role", ["admin", "agent"])
    .eq("is_active", true)
    .order("full_name");
  return data ?? [];
}

/** Makes search text safe to use inside a database filter. */
export function cleanSearch(q: string | string[] | undefined) {
  if (typeof q !== "string") return "";
  return q.replace(/[,()%*\\:."]/g, " ").trim().slice(0, 100);
}

export function pageNumber(p: string | string[] | undefined) {
  const n = Number(typeof p === "string" ? p : 1);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
