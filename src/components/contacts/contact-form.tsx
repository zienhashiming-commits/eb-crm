"use client";

import { useFormAction } from "@/lib/use-form-action";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Checkbox, Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { PREFERRED_CHANNELS } from "@/lib/constants";
import type { Contact, FormState } from "@/lib/types";

export function ContactForm({
  action,
  contact,
  cancelHref,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  contact?: Contact;
  cancelHref: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const err = state.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <FormMessage error={state.error} />
      <Card>
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name" htmlFor="full_name" required error={err.full_name} className="sm:col-span-2">
            <Input id="full_name" name="full_name" defaultValue={contact?.full_name} required />
          </Field>
          <Field label="Job title" htmlFor="job_title" error={err.job_title}>
            <Input id="job_title" name="job_title" defaultValue={contact?.job_title ?? ""} placeholder="e.g. HR Manager" />
          </Field>
          <Field label="Department" htmlFor="department" error={err.department}>
            <Input id="department" name="department" defaultValue={contact?.department ?? ""} placeholder="e.g. Human Resources" />
          </Field>
          <Field label="Mobile" htmlFor="mobile" error={err.mobile} hint="Used for WhatsApp, e.g. 012-345 6789">
            <Input id="mobile" name="mobile" type="tel" defaultValue={contact?.mobile ?? ""} />
          </Field>
          <Field label="Office phone" htmlFor="office_phone" error={err.office_phone}>
            <Input id="office_phone" name="office_phone" type="tel" defaultValue={contact?.office_phone ?? ""} />
          </Field>
          <Field label="Email" htmlFor="email" error={err.email}>
            <Input id="email" name="email" type="email" defaultValue={contact?.email ?? ""} />
          </Field>
          <Field label="Preferred channel" htmlFor="preferred_channel" error={err.preferred_channel}>
            <Select id="preferred_channel" name="preferred_channel" defaultValue={contact?.preferred_channel ?? ""}>
              <option value="">Not specified</option>
              {PREFERRED_CHANNELS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="space-y-3 sm:col-span-2">
            <Checkbox
              name="is_primary"
              label="Primary contact"
              hint="The main person you deal with at this company"
              defaultChecked={contact?.is_primary}
            />
            <Checkbox
              name="is_decision_maker"
              label="Decision maker"
              hint="Approves the insurance purchase or renewal"
              defaultChecked={contact?.is_decision_maker}
            />
          </div>
          <Field label="Notes" htmlFor="notes" error={err.notes} className="sm:col-span-2">
            <Textarea id="notes" name="notes" rows={3} defaultValue={contact?.notes ?? ""} />
          </Field>
        </CardBody>
      </Card>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <ButtonLink href={cancelHref} variant="secondary">
          Cancel
        </ButtonLink>
        <SubmitButton pending={pending}>{contact ? "Save changes" : "Add contact"}</SubmitButton>
      </div>
    </form>
  );
}
