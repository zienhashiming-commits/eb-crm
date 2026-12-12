"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  FileText,
  KanbanSquare,
  LayoutDashboard,
  ListChecks,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/types";

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  soon?: string; // phase in which it arrives
  adminOnly?: boolean;
};

const NAV: { heading?: string; items: NavItem[] }[] = [
  {
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    heading: "Clients",
    items: [
      { href: "/companies", label: "Companies", icon: Building2 },
      { href: "/contacts", label: "Contacts", icon: Users },
    ],
  },
  {
    heading: "Insurance",
    items: [
      { href: "/policies", label: "Policies", icon: ShieldCheck, soon: "Phase 2" },
      { href: "/renewals", label: "Renewals", icon: CalendarClock, soon: "Phase 2" },
    ],
  },
  {
    heading: "Sales",
    items: [
      { href: "/pipeline", label: "Pipeline", icon: KanbanSquare, soon: "Phase 3" },
      { href: "/quotations", label: "Quotations", icon: FileText, soon: "Phase 3" },
      { href: "/follow-ups", label: "Follow-ups", icon: ListChecks, soon: "Phase 4" },
    ],
  },
  {
    heading: "Insights",
    items: [{ href: "/reports", label: "Reports", icon: BarChart3, soon: "Phase 5" }],
  },
  {
    heading: "Admin",
    items: [
      { href: "/settings", label: "Team & settings", icon: Settings, adminOnly: true },
      { href: "/settings/audit", label: "Audit log", icon: ClipboardList, adminOnly: true, soon: "Phase 6" },
    ],
  },
];

function NavLinks({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-6" aria-label="Main">
      {NAV.map((group, gi) => {
        const items = group.items.filter((i) => !i.adminOnly || role === "admin");
        if (items.length === 0) return null;
        return (
          <div key={gi}>
            {group.heading && (
              <p className="mb-1.5 px-3 text-xs font-semibold tracking-wide text-brand-200/70 uppercase">
                {group.heading}
              </p>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active =
                  pathname === item.href ||
                  (pathname.startsWith(item.href + "/") &&
                    // "/settings" shouldn't light up while on "/settings/audit"
                    !items.some((o) => o.href !== item.href && pathname.startsWith(o.href)));
                const Icon = item.icon;
                const content = (
                  <>
                    <Icon className="size-4.5 shrink-0" aria-hidden />
                    <span className="flex-1">{item.label}</span>
                    {item.soon && (
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-brand-100/80">
                        {item.soon}
                      </span>
                    )}
                  </>
                );
                return (
                  <li key={item.href}>
                    {item.soon ? (
                      <span
                        className="flex cursor-default items-center gap-3 rounded-lg px-3 py-2 text-sm text-brand-100/50"
                        title={`Coming in ${item.soon}`}
                      >
                        {content}
                      </span>
                    ) : (
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-white/15 text-white"
                            : "text-brand-100 hover:bg-white/10 hover:text-white",
                        )}
                      >
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function Brand({ name }: { name: string }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-3">
      <span className="grid size-8 place-items-center rounded-lg bg-white text-sm font-bold text-brand-800">
        EB
      </span>
      <span className="truncate text-base font-semibold text-white">{name}</span>
    </Link>
  );
}

export function Sidebar({ role, businessName }: { role: Role; businessName: string }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-brand-950 lg:flex">
      <div className="flex h-16 items-center">
        <Brand name={businessName} />
      </div>
      <div className="flex-1 overflow-y-auto px-3 pt-2 pb-6">
        <NavLinks role={role} />
      </div>
    </aside>
  );
}

export function MobileNav({ role, businessName }: { role: Role; businessName: string }) {
  const pathname = usePathname();
  // Remember which page the drawer was opened on; it closes automatically when the page changes.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-ml-2 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-brand-950 shadow-xl">
            <div className="flex h-16 items-center justify-between pr-3">
              <Brand name={businessName} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-brand-100 hover:bg-white/10"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pt-2 pb-6">
              <NavLinks role={role} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
