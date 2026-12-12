"use client";

import { useFormAction } from "@/lib/use-form-action";
import { updateMyProfile, updateOrgSettings, updateTeamMember } from "@/actions/settings";
import { Checkbox, Field, FormMessage, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { ROLES } from "@/lib/constants";
import type { Profile } from "@/lib/types";

export function TeamMemberForm({ member, isSelf }: { member: Profile; isSelf: boolean }) {
  const { state, onSubmit, pending } = useFormAction(updateTeamMember.bind(null, member.id));
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-3">
      <Select name="role" defaultValue={member.role} className="w-32" aria-label={`Role for ${member.email}`}>
        {ROLES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </Select>
      <Checkbox name="is_active" label="Active" defaultChecked={member.is_active} disabled={isSelf} />
      {isSelf && <input type="hidden" name="is_active" value="on" />}
      <SubmitButton pending={pending} size="sm" variant="secondary">
        Save
      </SubmitButton>
      {state.error && <span className="text-xs text-red-600">{state.error}</span>}
      {state.success && <span className="text-xs text-emerald-700">{state.success}</span>}
    </form>
  );
}

export function OrgSettingsForm({
  businessName,
  agentsSeeAll,
}: {
  businessName: string;
  agentsSeeAll: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(updateOrgSettings);
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <FormMessage error={state.error} success={state.success} />
      <Field label="Business name" htmlFor="business_name" hint="Shown at the top of the CRM" error={state.fieldErrors?.business_name}>
        <Input id="business_name" name="business_name" defaultValue={businessName} maxLength={80} />
      </Field>
      <Checkbox
        name="agents_see_all"
        defaultChecked={agentsSeeAll}
        label="Agents can view all companies"
        hint="When off, agents only see companies assigned to them. Agents can only edit their own companies either way."
      />
      <SubmitButton pending={pending}>Save settings</SubmitButton>
    </form>
  );
}

export function MyProfileForm({ profile }: { profile: Profile }) {
  const { state, onSubmit, pending } = useFormAction(updateMyProfile);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormMessage error={state.error} success={state.success} />
      <Field label="Email" htmlFor="email" hint="Contact an admin to change your login email">
        <Input id="email" value={profile.email} disabled />
      </Field>
      <Field label="Full name" htmlFor="full_name" error={state.fieldErrors?.full_name}>
        <Input id="full_name" name="full_name" defaultValue={profile.full_name} required />
      </Field>
      <Field label="Mobile" htmlFor="phone" error={state.fieldErrors?.phone}>
        <Input id="phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} />
      </Field>
      <SubmitButton pending={pending}>Save profile</SubmitButton>
    </form>
  );
}
