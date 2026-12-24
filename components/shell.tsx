"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { update, useStore } from "@/lib/store";

const nav = [
  { href: "/", label: "Dashboard" },
  { href: "/products", label: "Products" },
  { href: "/stocks", label: "Stocks" },
  { href: "/billing", label: "Billing" },
  { href: "/quotations", label: "Quotations" },
  { href: "/gifts", label: "Gifts" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { role, loaded } = useStore();
  return (
    <div className="min-h-screen md:flex">
      <nav className="glass fixed bottom-0 inset-x-0 z-10 flex rounded-none print:hidden md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:flex-col md:gap-1 md:border-y-0 md:border-l-0 md:p-4">
        <p className="hidden px-2 pb-6 text-lg font-bold md:block">Gifting ERP</p>
        {nav.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`flex flex-1 flex-col items-center gap-1 p-3 text-xs md:flex-none md:flex-row md:gap-3 md:rounded-xl md:text-sm md:transition ${
              (href === "/" ? path === "/" : path.startsWith(href))
                ? "font-bold text-foreground md:bg-slate-100"
                : "text-muted-foreground hover:text-foreground md:hover:bg-slate-50"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <main className="flex-1 p-4 pb-24 md:p-8">
        <label className="mb-4 flex items-center justify-end gap-2 text-xs text-muted-foreground print:hidden">
          Role (demo)
          <select
            className="rounded-lg border bg-white px-2 py-1 text-foreground"
            value={role}
            onChange={(e) => update((s) => ({ ...s, role: e.target.value as "admin" | "staff" }))}
          >
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
          </select>
        </label>
        {!loaded && <p className="text-muted-foreground">Loading…</p>}
        {/* Rendered but hidden until the data arrives, so no page acts on an empty list. */}
        <div hidden={!loaded}>{children}</div>
      </main>
    </div>
  );
}
