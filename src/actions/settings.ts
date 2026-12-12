"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkbox, dbErrorMessage, optionalText } from "@/lib/validation";
import type { FormState } from "@/lib/types";

export async function updateTeamMember(userId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({ role: z.enum(["admin", "agent", "viewer", "pending"]), is_active: checkbox })
    .safeParse({ role: formData.get("role"), is_active: formData.get("is_active") ?? undefined });
  if (!parsed.success) return { error: "Invalid role." };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", userId);
  if (error) {
    return {
      error: error.message.includes("last active admin")
        ? "You can't remove the last admin."
        : dbErrorMessage(error),
    };
  }
  revalidatePath("/settings");
  return { success: "Saved" };
}

export async function updateOrgSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = z
    .object({
      business_name: z.string().trim().min(1, "Required").max(80),
      agents_see_all: checkbox,
    })
    .safeParse({
      business_name: formData.get("business_name"),
      agents_see_all: formData.get("agents_see_all") ?? undefined,
    });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.from("org_settings").update(parsed.data).eq("id", 1);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/", "layout");
  return { success: "Settings saved." };
}

export async function updateMyProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireStaff();
  const parsed = z
    .object({ full_name: z.string().trim().min(1, "Name is required").max(150), phone: optionalText(30) })
    .safeParse({ full_name: formData.get("full_name"), phone: formData.get("phone") ?? "" });
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", profile.id);
  if (error) return { error: dbErrorMessage(error) };
  revalidatePath("/", "layout");
  return { success: "Profile updated." };
}
