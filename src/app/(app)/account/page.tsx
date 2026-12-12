import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PasswordForm } from "@/components/password-form";
import { MyProfileForm } from "@/components/settings-forms";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const profile = await requireStaff();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My account" />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Profile" />
          <CardBody>
            <MyProfileForm profile={profile} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Change password" />
          <CardBody>
            <PasswordForm />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
