"use client";

import { useFormAction } from "@/lib/use-form-action";
import Link from "next/link";
import { requestPasswordReset } from "@/actions/auth";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

export default function ForgotPasswordPage() {
  const { state, onSubmit, pending } = useFormAction(requestPasswordReset);
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Reset your password</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">
        Enter your email and we&apos;ll send you a link to set a new password.
      </p>
      <form onSubmit={onSubmit} className="space-y-4">
        <FormMessage error={state.error} success={state.success} />
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
        </Field>
        <SubmitButton pending={pending} className="w-full" pendingText="Sending…">
          Send reset link
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-brand-700 hover:text-brand-800">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
