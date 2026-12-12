"use client";

import { useFormAction } from "@/lib/use-form-action";
import { updatePassword } from "@/actions/auth";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";

export function PasswordForm() {
  const { state, onSubmit, pending } = useFormAction(updatePassword);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormMessage error={state.error} success={state.success} />
      <Field
        label="New password"
        htmlFor="password"
        hint="At least 10 characters, with letters and numbers."
        error={state.fieldErrors?.password}
      >
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton pending={pending} pendingText="Updating…">Update password</SubmitButton>
    </form>
  );
}
