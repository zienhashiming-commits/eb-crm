import type { ReactNode } from "react";

// Centered card layout for login, password and "awaiting approval" pages.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 px-4 py-12">
      <div className="mb-8 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-white text-base font-bold text-brand-800">
          EB
        </span>
        <span className="text-xl font-semibold text-white">Employee Benefits CRM</span>
      </div>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-8">{children}</div>
      <p className="mt-8 text-xs text-brand-200/70">Private system · Authorised users only</p>
    </main>
  );
}
