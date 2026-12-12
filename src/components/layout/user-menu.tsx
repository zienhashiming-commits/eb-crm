import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/actions/auth";
import { initials } from "@/lib/format";
import { labelOf, ROLES } from "@/lib/constants";
import type { Profile } from "@/lib/types";

export function UserMenu({ profile }: { profile: Profile }) {
  return (
    <div className="flex items-center gap-1 sm:gap-3">
      <Link
        href="/account"
        className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-100"
        title="My account"
      >
        <span className="grid size-8 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">
          {initials(profile.full_name || profile.email)}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block text-sm leading-tight font-medium text-slate-900">
            {profile.full_name || profile.email}
          </span>
          <span className="block text-xs leading-tight text-slate-500">
            {labelOf(ROLES, profile.role)}
          </span>
        </span>
      </Link>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="size-4.5" />
        </button>
      </form>
    </div>
  );
}
