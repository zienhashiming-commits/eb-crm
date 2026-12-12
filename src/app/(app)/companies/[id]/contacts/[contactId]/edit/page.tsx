import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Trash2 } from "lucide-react";
import { canEdit, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { deleteContact, updateContact } from "@/actions/contacts";
import { ContactForm } from "@/components/contacts/contact-form";
import { ConfirmSubmitButton } from "@/components/ui/confirm-button";
import { PageHeader } from "@/components/ui/page-header";
import type { Contact } from "@/lib/types";

export const metadata: Metadata = { title: "Edit contact" };

export default async function EditContactPage({
  params,
}: PageProps<"/companies/[id]/contacts/[contactId]/edit">) {
  const { id, contactId } = await params;
  const profile = await requireStaff();
  if (!canEdit(profile)) redirect(`/companies/${id}`);

  const supabase = await createClient();
  const [{ data: company }, { data: contact }] = await Promise.all([
    supabase.from("companies").select("id, name").eq("id", id).maybeSingle(),
    supabase.from("contacts").select("*").eq("id", contactId).eq("company_id", id).maybeSingle<Contact>(),
  ]);
  if (!company || !contact) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={`Edit ${contact.full_name}`}
        description={company.name}
        back={{ href: `/companies/${id}`, label: company.name }}
        actions={
          <form action={deleteContact.bind(null, contactId, id)}>
            <ConfirmSubmitButton
              variant="secondary"
              className="text-red-600 hover:bg-red-50"
              message={`Delete contact ${contact.full_name}?`}
            >
              <Trash2 className="size-4" /> Delete
            </ConfirmSubmitButton>
          </form>
        }
      />
      <ContactForm
        action={updateContact.bind(null, contactId, id)}
        contact={contact}
        cancelHref={`/companies/${id}`}
      />
    </div>
  );
}
