"use client";

import { useFormAction } from "@/lib/use-form-action";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { COMPANY_STATUSES, INDUSTRIES, LEAD_SOURCES, MALAYSIAN_STATES } from "@/lib/constants";
import type { Company, FormState } from "@/lib/types";

type Owner = { id: string; full_name: string; email: string };

export function CompanyForm({
  action,
  company,
  owners,
  cancelHref,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  company?: Company;
  owners?: Owner[]; // only passed for admins
  cancelHref: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const err = state.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <FormMessage error={state.error} />

      <Card>
        <CardHeader title="Company details" />
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <Field label="Company name" htmlFor="name" required error={err.name} className="sm:col-span-2">
            <Input id="name" name="name" defaultValue={company?.name} required placeholder="e.g. Syarikat Maju Sdn Bhd" />
          </Field>
          <Field
            label="SSM registration no."
            htmlFor="registration_no"
            hint="New 12-digit format, e.g. 202001012345"
            error={err.registration_no}
          >
            <Input id="registration_no" name="registration_no" defaultValue={company?.registration_no ?? ""} />
          </Field>
          <Field label="Industry" htmlFor="industry" error={err.industry}>
            <Select id="industry" name="industry" defaultValue={company?.industry ?? ""}>
              <option value="">Select…</option>
              {INDUSTRIES.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </Select>
          </Field>
          <Field label="Number of employees" htmlFor="employee_count" error={err.employee_count}>
            <Input
              id="employee_count"
              name="employee_count"
              inputMode="numeric"
              defaultValue={company?.employee_count ?? ""}
            />
          </Field>
          <Field label="Status" htmlFor="status" error={err.status}>
            <Select id="status" name="status" defaultValue={company?.status ?? "prospect"}>
              {COMPANY_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Lead source" htmlFor="lead_source" error={err.lead_source}>
            <Select id="lead_source" name="lead_source" defaultValue={company?.lead_source ?? ""}>
              <option value="">Select…</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          {owners && (
            <Field label="Assigned to" htmlFor="owner_id" hint="Only admins can change this">
              <Select id="owner_id" name="owner_id" defaultValue={company?.owner_id ?? ""}>
                <option value="">Me</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.full_name || o.email}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Contact & address" />
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <Field label="Office phone" htmlFor="phone" error={err.phone}>
            <Input id="phone" name="phone" type="tel" defaultValue={company?.phone ?? ""} placeholder="03-1234 5678" />
          </Field>
          <Field label="General email" htmlFor="email" error={err.email}>
            <Input id="email" name="email" type="email" defaultValue={company?.email ?? ""} />
          </Field>
          <Field label="Website" htmlFor="website" error={err.website} className="sm:col-span-2">
            <Input id="website" name="website" defaultValue={company?.website ?? ""} placeholder="www.example.com.my" />
          </Field>
          <Field label="Address line 1" htmlFor="address_line1" error={err.address_line1} className="sm:col-span-2">
            <Input id="address_line1" name="address_line1" defaultValue={company?.address_line1 ?? ""} />
          </Field>
          <Field label="Address line 2" htmlFor="address_line2" error={err.address_line2} className="sm:col-span-2">
            <Input id="address_line2" name="address_line2" defaultValue={company?.address_line2 ?? ""} />
          </Field>
          <Field label="Postcode" htmlFor="postcode" error={err.postcode}>
            <Input id="postcode" name="postcode" inputMode="numeric" maxLength={5} defaultValue={company?.postcode ?? ""} />
          </Field>
          <Field label="City" htmlFor="city" error={err.city}>
            <Input id="city" name="city" defaultValue={company?.city ?? ""} />
          </Field>
          <Field label="State" htmlFor="state" error={err.state}>
            <Select id="state" name="state" defaultValue={company?.state ?? ""}>
              <option value="">Select…</option>
              {MALAYSIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Notes" />
        <CardBody>
          <Field label="Internal notes" htmlFor="notes" error={err.notes}>
            <Textarea id="notes" name="notes" rows={4} defaultValue={company?.notes ?? ""} />
          </Field>
        </CardBody>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <ButtonLink href={cancelHref} variant="secondary">
          Cancel
        </ButtonLink>
        <SubmitButton pending={pending}>{company ? "Save changes" : "Create company"}</SubmitButton>
      </div>
    </form>
  );
}
