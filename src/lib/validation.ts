import { z } from "zod";

// Turns empty form fields into null so the database stores "nothing" instead of "".
export const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const optionalEmail = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email address");

export const optionalInt = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v.replace(/,/g, "") : ""))
  .refine((v) => v === "" || /^\d+$/.test(v), "Enter a whole number")
  .transform((v) => (v === "" ? null : Number(v)));

export const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

/** Reads a submitted form into a plain object for validation. */
export function formToObject(formData: FormData) {
  const obj: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === "string") obj[key] = value;
  });
  return obj;
}

/** Friendly messages for common database errors. */
export function dbErrorMessage(error: { code?: string; message: string }) {
  if (error.code === "23505") return "A record with the same details already exists.";
  if (error.code === "42501") return "You don't have permission to do this.";
  if (error.code === "23503") return "This record is linked to something that no longer exists.";
  return "Something went wrong while saving. Please try again.";
}

/** Only allow redirects to pages inside this CRM (prevents phishing redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
