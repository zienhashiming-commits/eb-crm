import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Clock } from "lucide-react";
import { isStaff, requireUser } from "@/lib/auth";
import { signOut } from "@/actions/auth";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Awaiting approval" };

export default async function PendingPage() {
  const profile = await requireUser();
  if (isStaff(profile)) redirect("/dashboard");

  return (
    <div className="text-center">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-amber-100 text-amber-700">
        <Clock className="size-6" />
      </div>
      <h1 className="text-xl font-semibold text-slate-900">
        {profile.is_active ? "Awaiting approval" : "Account disabled"}
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        {profile.is_active
          ? "Your account has been created. An administrator needs to give you access before you can use the CRM."
          : "Your account has been disabled. Please contact your administrator."}
      </p>
      <p className="mt-2 text-sm text-slate-500">
        Signed in as <span className="font-medium text-slate-700">{profile.email}</span>
      </p>
      <form action={signOut} className="mt-6">
        <Button variant="secondary" type="submit">
          Sign out
        </Button>
      </form>
    </div>
  );
}
