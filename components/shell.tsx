"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";

const nav = [
  { href: "/", label: "Dashboard" },
  { href: "/products", label: "Products" },
  { href: "/stocks", label: "Stocks" },
  { href: "/billing", label: "Billing" },
  { href: "/quotations", label: "Quotations" },
  { href: "/gifts", label: "Gifts" },
  { href: "/account", label: "Account" },
];

async function logout() {
  await fetch("/api/auth", { method: "DELETE" });
  // A full reload, so nothing of this user stays in memory.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  location.href = "/login";
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { user, loaded } = useStore();
  // The login page stands on its own, without the menu.
  if (path === "/login") return <main className="grid min-h-screen place-items-center p-4">{children}</main>;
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
        {user && (
          <div className="mb-4 flex items-center justify-end gap-3 text-xs text-muted-foreground print:hidden">
            <span>
              {user.name} · <span className="capitalize">{user.role}</span>
            </span>
            <button onClick={logout} className="rounded-lg border bg-white px-2 py-1 text-foreground hover:bg-slate-50">
              Log out
            </button>
          </div>
        )}
        {!loaded && <p className="text-muted-foreground">Loading…</p>}
        {/* Rendered but hidden until the data arrives, so no page acts on an empty list. */}
        <div hidden={!loaded}>{children}</div>
      </main>
    </div>
  );
}
