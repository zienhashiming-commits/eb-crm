import Link from "next/link";
import { cn } from "@/lib/cn";

export function Pagination({
  page,
  pageSize,
  total,
  makeHref,
}: {
  page: number;
  pageSize: number;
  total: number;
  makeHref: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const link = (p: number, label: string, disabled: boolean) =>
    disabled ? (
      <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-300">{label}</span>
    ) : (
      <Link
        href={makeHref(p)}
        className={cn("rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50")}
      >
        {label}
      </Link>
    );
  return (
    <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-5 py-3">
      <p className="text-sm text-slate-500">
        {total === 0 ? "No results" : `Showing ${from}–${to} of ${total}`}
      </p>
      <div className="flex gap-2">
        {link(page - 1, "Previous", page <= 1)}
        {link(page + 1, "Next", page >= pages)}
      </div>
    </div>
  );
}
