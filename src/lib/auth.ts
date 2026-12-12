import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/**
 * The logged-in user's profile, or null. Cached per request, so calling it
 * from several components only hits the database once.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone, role, is_active, created_at")
    .eq("id", userId)
    .single();
  return (profile as Profile | null) ?? null;
});

/** Any logged-in user (including ones still waiting for approval). */
export async function requireUser() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return profile;
}

export function isStaff(p: Profile | null) {
  return Boolean(p && p.is_active && ["admin", "agent", "viewer"].includes(p.role));
}

/** Approved team member (admin, agent or viewer). */
export async function requireStaff() {
  const profile = await requireUser();
  if (!isStaff(profile)) redirect("/pending");
  return profile;
}

export async function requireAdmin() {
  const profile = await requireStaff();
  if (profile.role !== "admin") redirect("/dashboard");
  return profile;
}

/** Can this user create/edit records? (Viewers are read-only.) */
export function canEdit(p: Profile) {
  return p.role === "admin" || p.role === "agent";
}
