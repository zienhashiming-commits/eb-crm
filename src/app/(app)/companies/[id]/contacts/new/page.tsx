import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { canEdit, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createContact } from "@/actions/contacts";
import { ContactForm } from "@/components/contacts/contact-form";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Add contact" };

export default async function NewContactPage({ params }: PageProps<"/companies/[id]/contacts/new">) {
  const { id } = await params;
  const profile = await requireStaff();
  if (!canEdit(profile)) redirect(`/companies/${id}`);

  const supabase = await createClient();
  const { data: company } = await supabase.from("companies").select("id, name").eq("id", id).maybeSingle();
  if (!company) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add contact" description={company.name} back={{ href: `/companies/${id}`, label: company.name }} />
      <ContactForm action={createContact.bind(null, id)} cancelHref={`/companies/${id}`} />
    </div>
  );
}
