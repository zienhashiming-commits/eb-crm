import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarClock, CheckCircle2, Circle, Handshake, Plus, Users } from "lucide-react";
import { canEdit, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_STATUSES, labelOf } from "@/lib/constants";
import { formatDate, formatRM, greeting } from "@/lib/format";
import { Badge, companyTone } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Dashboard" };

const PHASES = [
  { name: "Setup, login & security", done: true },
  { name: "Companies & contacts", done: true },
  { name: "Policies (GHS, GTL) & renewals", done: false },
  { name: "Pipeline & quotations", done: false },
  { name: "Follow-ups & renewal reminders", done: false },
  { name: "Dashboard reports & Excel export", done: false },
  { name: "Security review & go-live", done: false },
];

export default async function DashboardPage() {
  const profile = await requireStaff();
  const supabase = await createClient();

  const count = (table: string, filter?: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => {
    const q = base(table);
    return filter ? filter(q) : q;
  };
  function base(table: string) {
    return supabase.from(table).select("id", { count: "exact", head: true });
  }

  const [companies, clients, prospects, contacts, renewals, recent] = await Promise.all([
    count("companies"),
    count("companies", (q) => q.eq("status", "active_client")),
    count("companies", (q) => q.eq("status", "prospect")),
    count("contacts"),
    supabase
      .from("upcoming_renewals")
      .select("policy_id, company_id, company_name, product_type, end_date, annual_premium, days_to_renewal")
      .gte("days_to_renewal", 0)
      .lte("days_to_renewal", 90)
      .order("end_date")
      .limit(8),
    supabase
      .from("companies")
      .select("id, name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const stats = [
    { label: "Companies", value: companies.count ?? 0, icon: Building2, href: "/companies" },
    { label: "Active clients", value: clients.count ?? 0, icon: Handshake, href: "/companies?status=active_client" },
    { label: "Prospects", value: prospects.count ?? 0, icon: Building2, href: "/companies?status=prospect" },
    { label: "Contacts", value: contacts.count ?? 0, icon: Users, href: "/contacts" },
  ];

  const firstName = (profile.full_name || "").split(" ")[0];

  return (
    <>
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ""}`}
        description="Here's what's happening with your clients."
        actions={
          canEdit(profile) && (
            <ButtonLink href="/companies/new">
              <Plus className="size-4" /> Add company
            </ButtonLink>
          )
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300 hover:shadow"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">{s.label}</span>
              <s.icon className="size-5 text-slate-400 group-hover:text-brand-600" aria-hidden />
            </div>
            <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{s.value}</div>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Renewals in the next 90 days" description="Policies are added in Phase 2." />
          {(renewals.data ?? []).length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="size-6" />}
              title="No upcoming renewals"
              description="Once you add policies, renewals due within 90 days will appear here, colour-coded by urgency."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {renewals.data!.map((r) => (
                <li key={r.policy_id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link href={`/companies/${r.company_id}`} className="font-medium text-slate-900 hover:text-brand-700">
                      {r.company_name}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {r.product_type} · renews {formatDate(r.end_date)} · {formatRM(r.annual_premium)}
                    </div>
                  </div>
                  <Badge tone={r.days_to_renewal <= 30 ? "red" : r.days_to_renewal <= 60 ? "amber" : "green"}>
                    {r.days_to_renewal} days
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="CRM build progress" />
          <CardBody>
            <ol className="space-y-3">
              {PHASES.map((p, i) => (
                <li key={p.name} className="flex items-center gap-3 text-sm">
                  {p.done ? (
                    <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="size-5 shrink-0 text-slate-300" />
                  )}
                  <span className={p.done ? "text-slate-900" : "text-slate-500"}>
                    <span className="text-slate-400">{i}.</span> {p.name}
                  </span>
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="Recently added companies" />
          {(recent.data ?? []).length === 0 ? (
            <EmptyState icon={<Building2 className="size-6" />} title="No companies yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.data!.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <Link href={`/companies/${c.id}`} className="font-medium text-slate-900 hover:text-brand-700">
                    {c.name}
                  </Link>
                  <div className="flex items-center gap-3">
                    <span className="hidden text-xs text-slate-500 sm:inline">{formatDate(c.created_at)}</span>
                    <Badge tone={companyTone(c.status)}>{labelOf(COMPANY_STATUSES, c.status)}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
