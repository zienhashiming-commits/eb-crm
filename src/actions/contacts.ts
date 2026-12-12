"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { canEdit, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PREFERRED_CHANNELS } from "@/lib/constants";
import {
  checkbox,
  dbErrorMessage,
  formToObject,
  optionalEmail,
  optionalText,
} from "@/lib/validation";
import type { FormState } from "@/lib/types";

const contactSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(150),
  job_title: optionalText(100),
  department: optionalText(100),
  email: optionalEmail,
  mobile: optionalText(30).refine(
    (v) => v === null || /^[+\d][\d\s-]{7,19}$/.test(v),
    "Enter a valid phone number, e.g. 012-345 6789",
  ),
  office_phone: optionalText(30),
  preferred_channel: z
    .enum(["", ...PREFERRED_CHANNELS.map((c) => c.value)])
    .optional()
    .transform((v) => (v ? v : null)),
  is_primary: checkbox,
  is_decision_maker: checkbox,
  notes: optionalText(5000),
});

async function clearOtherPrimary(companyId: string, keepId: string) {
  const supabase = await createClient();
  await supabase
    .from("contacts")
    .update({ is_primary: false })
    .eq("company_id", companyId)
    .neq("id", keepId)
    .eq("is_primary", true);
}

export async function createContact(
  companyId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await requireStaff();
  if (!canEdit(profile)) return { error: "You have read-only access." };

  const parsed = contactSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("contacts")
    .insert({ ...parsed.data, company_id: companyId })
    .select("id")
    .single();
  if (error) return { error: dbErrorMessage(error) };

  if (parsed.data.is_primary) await clearOtherPrimary(companyId, created.id);

  revalidatePath(`/companies/${companyId}`);
  redirect(`/companies/${companyId}#contacts`);
}

export async function updateContact(
  contactId: string,
  companyId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await requireStaff();
  if (!canEdit(profile)) return { error: "You have read-only access." };

  const parsed = contactSchema.safeParse(formToObject(formData));
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("contacts")
    .update(parsed.data)
    .eq("id", contactId)
    .eq("company_id", companyId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!updated?.length) return { error: "You don't have permission to edit this contact." };

  if (parsed.data.is_primary) await clearOtherPrimary(companyId, contactId);

  revalidatePath(`/companies/${companyId}`);
  revalidatePath("/contacts");
  redirect(`/companies/${companyId}#contacts`);
}

export async function deleteContact(contactId: string, companyId: string) {
  const profile = await requireStaff();
  if (!canEdit(profile)) throw new Error("You have read-only access.");
  const supabase = await createClient();
  const { error } = await supabase.from("contacts").delete().eq("id", contactId);
  if (error) throw new Error(dbErrorMessage(error));
  revalidatePath(`/companies/${companyId}`);
  revalidatePath("/contacts");
  redirect(`/companies/${companyId}#contacts`);
}
