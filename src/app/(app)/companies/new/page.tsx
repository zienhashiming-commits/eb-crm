import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/auth";
import { getAssignableUsers } from "@/lib/data";
import { createCompany } from "@/actions/companies";
import { CompanyForm } from "@/components/companies/company-form";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Add company" };

export default async function NewCompanyPage() {
  const profile = await requireStaff();
  if (!canEdit(profile)) redirect("/companies");
  const owners = profile.role === "admin" ? await getAssignableUsers() : undefined;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add company" back={{ href: "/companies", label: "Companies" }} />
      <CompanyForm action={createCompany} owners={owners} cancelHref="/companies" />
    </div>
  );
}
