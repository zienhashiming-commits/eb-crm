import type { ReactNode } from "react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MobileNav, Sidebar } from "@/components/layout/nav";
import { UserMenu } from "@/components/layout/user-menu";

// The frame around every logged-in page: sidebar, top bar, content area.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("org_settings")
    .select("business_name")
    .single();
  const businessName = settings?.business_name ?? "EB CRM";

  return (
    <div className="min-h-screen">
      <Sidebar role={profile.role} businessName={businessName} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <MobileNav role={profile.role} businessName={businessName} />
            <span className="font-semibold text-slate-900 lg:hidden">{businessName}</span>
          </div>
          <UserMenu profile={profile} />
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
