import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageCircle, Phone, Search, Users } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cleanSearch, pageNumber } from "@/lib/data";
import { whatsappLink } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";

export const metadata: Metadata = { title: "Contacts" };

const PAGE_SIZE = 30;

type Row = {
  id: string;
  full_name: string;
  job_title: string | null;
  email: string | null;
  mobile: string | null;
  is_primary: boolean;
  is_decision_maker: boolean;
  company: { id: string; name: string } | null;
};

export default async function ContactsPage({ searchParams }: PageProps<"/contacts">) {
  await requireStaff();
  const sp = await searchParams;
  const q = cleanSearch(sp.q);
  const page = pageNumber(sp.page);

  const supabase = await createClient();
  let query = supabase
    .from("contacts")
    .select("id, full_name, job_title, email, mobile, is_primary, is_decision_maker, company:companies(id, name)", {
      count: "exact",
    })
    .order("full_name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,job_title.ilike.%${q}%,mobile.ilike.%${q}%`);

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader
        title="Contacts"
        description="Everyone you deal with across all your companies. Add contacts from a company's page."
      />
      <Card>
        <form className="flex gap-3 border-b border-slate-100 p-4" role="search">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input name="q" defaultValue={q} placeholder="Search name, job title, email or phone" className="pl-9" aria-label="Search contacts" />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>

        {rows.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title={q ? "No contacts match your search" : "No contacts yet"}
            description={q ? undefined : "Open a company and click “Add contact”."}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((c) => {
              const wa = whatsappLink(c.mobile);
              return (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900">{c.full_name}</span>
                      {c.is_primary && <Badge tone="brand">Primary</Badge>}
                      {c.is_decision_maker && <Badge tone="violet">Decision maker</Badge>}
                    </div>
                    <div className="truncate text-sm text-slate-500">
                      {c.job_title ? `${c.job_title} · ` : ""}
                      {c.company && (
                        <Link href={`/companies/${c.company.id}`} className="text-brand-700 hover:underline">
                          {c.company.name}
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {wa && (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-emerald-700" aria-label={`WhatsApp ${c.full_name}`}>
                        <MessageCircle className="size-4" />
                      </a>
                    )}
                    {c.mobile && (
                      <a href={`tel:${c.mobile}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700" aria-label={`Call ${c.full_name}`}>
                        <Phone className="size-4" />
                      </a>
                    )}
                    {c.email && (
                      <a href={`mailto:${c.email}`} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700" aria-label={`Email ${c.full_name}`}>
                        <Mail className="size-4" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={count ?? 0}
          makeHref={(p) => {
            const params = new URLSearchParams();
            if (q) params.set("q", q);
            if (p > 1) params.set("page", String(p));
            const s = params.toString();
            return `/contacts${s ? `?${s}` : ""}`;
          }}
        />
      </Card>
    </>
  );
}
