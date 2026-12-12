import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { OrgSettingsForm, TeamMemberForm } from "@/components/settings-forms";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Team & settings" };

export default async function SettingsPage() {
  const me = await requireAdmin();
  const supabase = await createClient();
  const [{ data: members }, { data: settings }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, phone, role, is_active, created_at")
      .order("created_at"),
    supabase.from("org_settings").select("business_name, agents_see_all").single(),
  ]);
  const team = (members ?? []) as Profile[];
  const pending = team.filter((m) => m.role === "pending" && m.is_active).length;

  return (
    <>
      <PageHeader title="Team & settings" description="Manage who can access the CRM and what they can do." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Team members"
            description={pending ? `${pending} user(s) waiting for approval` : "Everyone with a login"}
          />
          <ul className="divide-y divide-slate-100">
            {team.map((m) => (
              <li key={m.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">{m.full_name || "(no name yet)"}</span>
                    {m.id === me.id && <Badge>You</Badge>}
                    {m.role === "pending" && m.is_active && <Badge tone="amber">Needs approval</Badge>}
                    {!m.is_active && <Badge tone="red">Disabled</Badge>}
                  </div>
                  <div className="text-sm text-slate-500">
                    {m.email} · joined {formatDate(m.created_at)}
                  </div>
                </div>
                <TeamMemberForm member={m} isSelf={m.id === me.id} />
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Settings" />
            <CardBody>
              <OrgSettingsForm
                businessName={settings?.business_name ?? "EB CRM"}
                agentsSeeAll={settings?.agents_see_all ?? false}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Adding a team member" />
            <CardBody className="space-y-3 text-sm text-slate-600">
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  In Supabase, open <strong>Authentication → Users → Add user → Send invitation</strong>, and enter
                  their email.
                </li>
                <li>They click the link in the email and set a password.</li>
                <li>They appear here as <strong>Pending</strong>. Choose their role and click Save.</li>
              </ol>
              <div className="space-y-1 border-t border-slate-100 pt-3">
                {ROLES.map((r) => (
                  <p key={r.value}>
                    <strong className="text-slate-800">{r.label}:</strong> {r.help}
                  </p>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
