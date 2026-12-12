import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarClock,
  FileText,
  Globe,
  ListChecks,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Star,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_STATUSES, labelOf, PREFERRED_CHANNELS } from "@/lib/constants";
import { formatDate, formatNumber, websiteHref, whatsappLink } from "@/lib/format";
import { deleteCompany } from "@/actions/companies";
import { Badge, companyTone } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmSubmitButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import type { Company, Contact } from "@/lib/types";

type CompanyWithOwner = Company & { owner: { full_name: string; email: string } | null };

export async function generateMetadata({ params }: PageProps<"/companies/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("companies").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Company" };
}

export default async function CompanyPage({ params }: PageProps<"/companies/[id]">) {
  const { id } = await params;
  const profile = await requireStaff();
  const supabase = await createClient();

  const [{ data: company }, { data: contactRows }] = await Promise.all([
    supabase
      .from("companies")
      .select("*, owner:profiles!companies_owner_id_fkey(full_name, email)")
      .eq("id", id)
      .maybeSingle<CompanyWithOwner>(),
    supabase
      .from("contacts")
      .select("*")
      .eq("company_id", id)
      .order("is_primary", { ascending: false })
      .order("full_name"),
  ]);
  if (!company) notFound();
  const contacts = (contactRows ?? []) as Contact[];

  const editable =
    profile.role === "admin" || (profile.role === "agent" && company.owner_id === profile.id);
  const address = [
    company.address_line1,
    company.address_line2,
    [company.postcode, company.city].filter(Boolean).join(" "),
    company.state,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <PageHeader
        back={{ href: "/companies", label: "Companies" }}
        title={company.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={companyTone(company.status)}>{labelOf(COMPANY_STATUSES, company.status)}</Badge>
            {company.registration_no && <span>SSM {company.registration_no}</span>}
            {company.industry && <span>· {company.industry}</span>}
          </span>
        }
        actions={
          <>
            {editable && (
              <ButtonLink href={`/companies/${id}/edit`} variant="secondary">
                <Pencil className="size-4" /> Edit
              </ButtonLink>
            )}
            {profile.role === "admin" && (
              <form action={deleteCompany.bind(null, id)}>
                <ConfirmSubmitButton
                  variant="secondary"
                  className="text-red-600 hover:bg-red-50"
                  message={`Delete ${company.name}? This also deletes its contacts, policies, quotations and activities. This cannot be undone.`}
                >
                  <Trash2 className="size-4" /> Delete
                </ConfirmSubmitButton>
              </form>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: company details */}
        <div className="order-2 space-y-6 lg:order-1 lg:col-span-1">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <dl className="space-y-4 text-sm">
                <Detail icon={<Users className="size-4" />} label="Employees">
                  {formatNumber(company.employee_count)}
                </Detail>
                <Detail icon={<Phone className="size-4" />} label="Office phone">
                  {company.phone ? (
                    <a href={`tel:${company.phone}`} className="text-brand-700 hover:underline">
                      {company.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </Detail>
                <Detail icon={<Mail className="size-4" />} label="Email">
                  {company.email ? (
                    <a href={`mailto:${company.email}`} className="break-all text-brand-700 hover:underline">
                      {company.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </Detail>
                <Detail icon={<Globe className="size-4" />} label="Website">
                  {company.website ? (
                    <a
                      href={websiteHref(company.website)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all text-brand-700 hover:underline"
                    >
                      {company.website}
                    </a>
                  ) : (
                    "—"
                  )}
                </Detail>
                <Detail icon={<MapPin className="size-4" />} label="Address">
                  {address || "—"}
                </Detail>
                <Detail icon={<UserCheck className="size-4" />} label="Assigned to">
                  {company.owner?.full_name || company.owner?.email || "—"}
                </Detail>
              </dl>
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <div>
                  <div className="font-medium text-slate-700">Lead source</div>
                  {company.lead_source ?? "—"}
                </div>
                <div>
                  <div className="font-medium text-slate-700">Added on</div>
                  {formatDate(company.created_at)}
                </div>
              </div>
            </CardBody>
          </Card>

          {company.notes && (
            <Card>
              <CardHeader title="Notes" />
              <CardBody>
                <p className="text-sm whitespace-pre-wrap text-slate-700">{company.notes}</p>
              </CardBody>
            </Card>
          )}
        </div>

        {/* Right column: contacts and upcoming modules */}
        <div className="order-1 space-y-6 lg:order-2 lg:col-span-2">
          <Card>
            <div id="contacts" className="scroll-mt-24" />
            <CardHeader
              title="Contacts"
              description="HR, finance and decision makers at this company."
              action={
                editable && (
                  <ButtonLink href={`/companies/${id}/contacts/new`} size="sm">
                    <Plus className="size-4" /> Add contact
                  </ButtonLink>
                )
              }
            />
            {contacts.length === 0 ? (
              <EmptyState
                icon={<Users className="size-6" />}
                title="No contacts yet"
                description="Add the HR manager or the person you deal with."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {contacts.map((c) => {
                  const wa = whatsappLink(c.mobile);
                  return (
                    <li key={c.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-900">{c.full_name}</span>
                          {c.is_primary && (
                            <Badge tone="brand">
                              <Star className="mr-1 size-3" /> Primary
                            </Badge>
                          )}
                          {c.is_decision_maker && <Badge tone="violet">Decision maker</Badge>}
                        </div>
                        <div className="mt-0.5 text-sm text-slate-500">
                          {[c.job_title, c.department].filter(Boolean).join(" · ") || "—"}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                          {c.mobile && <span>📱 {c.mobile}</span>}
                          {c.office_phone && <span>☎ {c.office_phone}</span>}
                          {c.email && <span className="break-all">✉ {c.email}</span>}
                          {c.preferred_channel && (
                            <span>Prefers {labelOf(PREFERRED_CHANNELS, c.preferred_channel)}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {wa && (
                          <IconLink href={wa} label={`WhatsApp ${c.full_name}`} external>
                            <MessageCircle className="size-4" />
                          </IconLink>
                        )}
                        {c.mobile && (
                          <IconLink href={`tel:${c.mobile}`} label={`Call ${c.full_name}`}>
                            <Phone className="size-4" />
                          </IconLink>
                        )}
                        {c.email && (
                          <IconLink href={`mailto:${c.email}`} label={`Email ${c.full_name}`}>
                            <Mail className="size-4" />
                          </IconLink>
                        )}
                        {editable && (
                          <IconLink href={`/companies/${id}/contacts/${c.id}/edit`} label={`Edit ${c.full_name}`}>
                            <Pencil className="size-4" />
                          </IconLink>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <div className="grid gap-6 sm:grid-cols-3">
            <ComingSoon icon={<CalendarClock className="size-5" />} title="Policies & renewals" phase="Phase 2" />
            <ComingSoon icon={<FileText className="size-5" />} title="Pipeline & quotations" phase="Phase 3" />
            <ComingSoon icon={<ListChecks className="size-5" />} title="Activities & follow-ups" phase="Phase 4" />
          </div>
        </div>
      </div>
    </>
  );
}

function Detail({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="mt-0.5 text-slate-400" title={label}>
        {icon}
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0 text-slate-700">{children}</dd>
    </div>
  );
}

function IconLink({
  href,
  label,
  external,
  children,
}: {
  href: string;
  label: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  const cls = "rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700";
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={cls} aria-label={label} title={label}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      className={cls}
      aria-label={label}
      title={label}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}

function ComingSoon({ icon, title, phase }: { icon: React.ReactNode; title: string; phase: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white/50 p-4 text-center">
      <div className="mx-auto mb-2 grid size-9 place-items-center rounded-full bg-slate-100 text-slate-400">{icon}</div>
      <div className="text-sm font-medium text-slate-700">{title}</div>
      <div className="text-xs text-slate-400">Coming in {phase}</div>
    </div>
  );
}
