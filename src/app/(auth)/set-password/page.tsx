import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "@/components/password-form";

export const metadata: Metadata = { title: "Set password" };

// Reached from the invitation / password-reset email.
export default async function SetPasswordPage() {
  const profile = await requireUser();
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Set your password</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">
        Signed in as <span className="font-medium text-slate-700">{profile.email}</span>
      </p>
      <PasswordForm />
      <p className="mt-6 text-center text-sm">
        <Link href="/dashboard" className="font-medium text-brand-700 hover:text-brand-800">
          Continue to the CRM
        </Link>
      </p>
    </>
  );
}
