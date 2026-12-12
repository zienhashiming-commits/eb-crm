import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus, Search } from "lucide-react";
import { canEdit, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cleanSearch, pageNumber } from "@/lib/data";
import { COMPANY_STATUSES, labelOf, MALAYSIAN_STATES } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import { Badge, companyTone } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";

export const metadata: Metadata = { title: "Companies" };

const PAGE_SIZE = 25;

type Row = {
  id: string;
  name: string;
  registration_no: string | null;
  industry: string | null;
  state: string | null;
  city: string | null;
  status: string;
  employee_count: number | null;
  owner: { full_name: string; email: string } | null;
  contacts: { count: number }[];
};

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const profile = await requireStaff();
  const sp = await searchParams;
  const q = cleanSearch(sp.q);
  const status = typeof sp.status === "string" ? sp.status : "";
  const state = typeof sp.state === "string" ? sp.state : "";
  const page = pageNumber(sp.page);

  const supabase = await createClient();
  let query = supabase
    .from("companies")
    .select(
      "id, name, registration_no, industry, state, city, status, employee_count, " +
        "owner:profiles!companies_owner_id_fkey(full_name, email), contacts(count)",
      { count: "exact" },
    )
    .order("name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (q) query = query.or(`name.ilike.%${q}%,registration_no.ilike.%${q}%,city.ilike.%${q}%`);
  if (status) query = query.eq("status", status);
  if (state) query = query.eq("state", state);

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const filtered = Boolean(q || status || state);

  const makeHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (state) params.set("state", state);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/companies${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Companies"
        description="Your clients and prospects."
        actions={
          canEdit(profile) && (
            <ButtonLink href="/companies/new">
              <Plus className="size-4" /> Add company
            </ButtonLink>
          )
        }
      />

      <Card>
        <form className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search name, SSM no. or city"
              className="pl-9"
              aria-label="Search companies"
            />
          </div>
          <Select name="status" defaultValue={status} className="sm:w-44" aria-label="Filter by status">
            <option value="">All statuses</option>
            {COMPANY_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
          <Select name="state" defaultValue={state} className="sm:w-48" aria-label="Filter by state">
            <option value="">All states</option>
            {MALAYSIAN_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
        </form>

        {rows.length === 0 ? (
          <EmptyState
            icon={<Building2 className="size-6" />}
            title={filtered ? "No companies match your search" : "No companies yet"}
            description={
              filtered ? "Try a different search or clear the filters." : "Add your first client or prospect to get started."
            }
            action={
              filtered ? (
                <ButtonLink href="/companies" variant="secondary">
                  Clear filters
                </ButtonLink>
              ) : (
                canEdit(profile) && <ButtonLink href="/companies/new">Add company</ButtonLink>
              )
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Company</th>
                    <th className="px-5 py-3">Industry</th>
                    <th className="px-5 py-3">Location</th>
                    <th className="px-5 py-3 text-right">Employees</th>
                    <th className="px-5 py-3 text-right">Contacts</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Assigned to</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <Link href={`/companies/${c.id}`} className="font-medium text-slate-900 hover:text-brand-700">
                          {c.name}
                        </Link>
                        {c.registration_no && <div className="text-xs text-slate-500">{c.registration_no}</div>}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{c.industry ?? "—"}</td>
                      <td className="px-5 py-3 text-slate-600">
                        {[c.city, c.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="px-5 py-3 text-right text-slate-600 tabular-nums">
                        {formatNumber(c.employee_count)}
                      </td>
                      <td className="px-5 py-3 text-right text-slate-600 tabular-nums">
                        {c.contacts[0]?.count ?? 0}
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={companyTone(c.status)}>{labelOf(COMPANY_STATUSES, c.status)}</Badge>
                      </td>
                      <td className="px-5 py-3 text-slate-600">{c.owner?.full_name || c.owner?.email || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {rows.map((c) => (
                <li key={c.id}>
                  <Link href={`/companies/${c.id}`} className="block px-4 py-3 active:bg-slate-50">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-medium text-slate-900">{c.name}</span>
                      <Badge tone={companyTone(c.status)}>{labelOf(COMPANY_STATUSES, c.status)}</Badge>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {[c.industry, [c.city, c.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ") ||
                        "No details yet"}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} makeHref={makeHref} />
      </Card>
    </>
  );
}
