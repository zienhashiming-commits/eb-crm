import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getAssignableUsers } from "@/lib/data";
import { updateCompany } from "@/actions/companies";
import { CompanyForm } from "@/components/companies/company-form";
import { PageHeader } from "@/components/ui/page-header";
import type { Company } from "@/lib/types";

export const metadata: Metadata = { title: "Edit company" };

export default async function EditCompanyPage({ params }: PageProps<"/companies/[id]/edit">) {
  const { id } = await params;
  const profile = await requireStaff();
  if (!canEdit(profile)) redirect(`/companies/${id}`);

  const supabase = await createClient();
  const { data: company } = await supabase.from("companies").select("*").eq("id", id).maybeSingle<Company>();
  if (!company) notFound();
  if (profile.role === "agent" && company.owner_id !== profile.id) redirect(`/companies/${id}`);

  const owners = profile.role === "admin" ? await getAssignableUsers() : undefined;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit ${company.name}`} back={{ href: `/companies/${id}`, label: company.name }} />
      <CompanyForm
        action={updateCompany.bind(null, id)}
        company={company}
        owners={owners}
        cancelHref={`/companies/${id}`}
      />
    </div>
  );
}
