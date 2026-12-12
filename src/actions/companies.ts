"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { canEdit, requireAdmin, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_STATUSES, MALAYSIAN_STATES } from "@/lib/constants";
import {
  dbErrorMessage,
  formToObject,
  optionalEmail,
  optionalInt,
  optionalText,
} from "@/lib/validation";
import type { FormState } from "@/lib/types";

const companySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(200),
  registration_no: optionalText(30),
  industry: optionalText(100),
  employee_count: optionalInt,
  status: z.enum(COMPANY_STATUSES.map((s) => s.value) as [string, ...string[]]),
  lead_source: optionalText(100),
  phone: optionalText(30),
  email: optionalEmail,
  website: optionalText(200),
  address_line1: optionalText(200),
  address_line2: optionalText(200),
  postcode: optionalText(10).refine((v) => v === null || /^\d{5}$/.test(v), "Postcode must be 5 digits"),
  city: optionalText(100),
  state: optionalText(50).refine(
    (v) => v === null || (MALAYSIAN_STATES as readonly string[]).includes(v),
    "Choose a state from the list",
  ),
  owner_id: z.string().uuid().optional().or(z.literal("")),
  notes: optionalText(5000),
});

function parse(formData: FormData) {
  return companySchema.safeParse(formToObject(formData));
}

export async function createCompany(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireStaff();
  if (!canEdit(profile)) return { error: "You have read-only access." };

  const parsed = parse(formData);
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const { owner_id, ...data } = parsed.data;

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("companies")
    .insert({
      ...data,
      registration_no: data.registration_no?.toUpperCase() ?? null,
      // Only admins can assign a company to someone else.
      owner_id: profile.role === "admin" && owner_id ? owner_id : profile.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { fieldErrors: { registration_no: ["A company with this SSM number already exists"] } };
    }
    return { error: dbErrorMessage(error) };
  }

  revalidatePath("/companies");
  redirect(`/companies/${created.id}`);
}

export async function updateCompany(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await requireStaff();
  if (!canEdit(profile)) return { error: "You have read-only access." };

  const parsed = parse(formData);
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const { owner_id, ...data } = parsed.data;

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("companies")
    .update({
      ...data,
      registration_no: data.registration_no?.toUpperCase() ?? null,
      ...(profile.role === "admin" && owner_id ? { owner_id } : {}),
    })
    .eq("id", id)
    .select("id");

  if (error) {
    if (error.code === "23505") {
      return { fieldErrors: { registration_no: ["A company with this SSM number already exists"] } };
    }
    return { error: dbErrorMessage(error) };
  }
  if (!updated?.length) return { error: "You don't have permission to edit this company." };

  revalidatePath("/companies");
  revalidatePath(`/companies/${id}`);
  redirect(`/companies/${id}`);
}

export async function deleteCompany(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("companies").delete().eq("id", id);
  if (error) throw new Error(dbErrorMessage(error));
  revalidatePath("/companies");
  redirect("/companies");
}
