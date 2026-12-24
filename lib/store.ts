"use client";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { MAIN, S1, S2 } from "./inventory-seed";

export type Product = {
  id: string; name: string; sku: string; price: number; cost: number; stock: number; min: number; photo?: string; priceUpdated?: string;
  // From the stock list: row number, category, variant, status, notes and the section it sits in.
  srNo?: number; category?: string; variant?: string; status?: string; notes?: string; section?: string;
};
export type Quotation = {
  id: string; date: string; validUntil: string; customer: string; phone: string; email: string;
  items: { pid: string; name: string; qty: number; price: number }[];
  subtotal: number; discount: number; gstRate: number; gst: number; total: number;
  invoiceId?: string;
};
export type Invoice = {
  id: string; date: string; customer: string; phone: string; email: string;
  items: { pid: string; name: string; qty: number; price: number }[];
  subtotal: number; discount: number; gstRate: number; gst: number; total: number;
  paid: number; payments: { amount: number; method: string; date: string }[];
  cancelled?: { date: string; reason: string; refund: number; method: string };
};
export type Gift = { id: string; date: string; pid: string; name: string; qty: number; cost: number; reason: string; note: string };
type State = { products: Product[]; invoices: Invoice[]; quotations: Quotation[]; gifts: Gift[]; role: "admin" | "staff"; user: SessionUser | null; loaded: boolean };
export type SessionUser = { id: string; username: string; name: string; role: "admin" | "staff" };

export const round = (n: number) => Math.round(n * 100) / 100;
// Stock-list order: Main list, then Section I, then Section II, each by Sr. No.
// Hand-added products (no section) go last, in the order they were added.
const SECTION_RANK: Record<string, number> = { [MAIN]: 0, [S1]: 1, [S2]: 2 };
export const inListOrder = (ps: Product[]) =>
  [...ps].sort(
    (a, b) =>
      (SECTION_RANK[a.section ?? ""] ?? 3) - (SECTION_RANK[b.section ?? ""] ?? 3) ||
      (a.srNo ?? 1e9) - (b.srNo ?? 1e9),
  );
export const quoteStatus = (q: Quotation) =>
  q.invoiceId ? "Converted" : new Date(q.validUntil) < new Date(new Date().toDateString()) ? "Expired" : "Open";
export const payStatus = (i: Invoice) => (i.cancelled ? "Cancelled" : i.paid >= i.total ? "Paid" : i.paid > 0 ? "Partial" : "Unpaid");

// Data lives in the SQLite database on the server (lib/db.ts, /api/data). This file keeps a copy in memory
// for the pages, sends each change to the server, and refreshes now and then so both users see the same bills and stock.
const OLD_KEY = "gifting-erp"; // where the browser-only version saved everything; moved into the database once
const TABLES = ["products", "invoices", "quotations", "gifts"] as const;
type Data = Pick<State, (typeof TABLES)[number]>;
type Row = { id: string } & Record<string, unknown>;
type Change =
  | { table: string; op: "insert"; row: Row }
  | { table: string; op: "patch"; id: string; fields: Record<string, unknown>; stockDelta?: number }
  | { table: string; op: "delete"; id: string };

const empty: State = { products: [], invoices: [], quotations: [], gifts: [], role: "staff", user: null, loaded: false };
let state: State = empty;
const listeners = new Set<() => void>();
const emit = (next: State) => ((state = next), listeners.forEach((l) => l()));

let version = 0; // bumped on every local change, so a refresh that started earlier can't undo it
let saving = 0;
let queue = Promise.resolve();

async function load() {
  if (saving) return;
  const v = version;
  try {
    const res = await fetch("/api/data", { cache: "no-store" });
    if (res.status === 401) return toLogin();
    if (!res.ok) throw new Error(await res.text());
    const { user, ...data } = (await res.json()) as Data & { user: SessionUser };
    if (v === version && !saving) emit({ ...state, ...data, user, role: user.role, loaded: true });
  } catch {
    if (!state.loaded) setTimeout(load, 3000);
  }
}

// Not logged in (or the session ended): go to the login page and come back here afterwards.
function toLogin() {
  if (location.pathname === "/login") return;
  // A full reload: the store starts fresh after logging in.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
}

function diff(prev: State, next: State): Change[] {
  const out: Change[] = [];
  for (const t of TABLES) {
    const before = new Map((prev[t] as Row[]).map((r) => [r.id, r]));
    const kept = new Set<string>();
    for (const row of next[t] as Row[]) {
      kept.add(row.id);
      const old = before.get(row.id);
      if (!old) out.push({ table: t, op: "insert", row });
      else if (old !== row) {
        const fields: Record<string, unknown> = {};
        let stockDelta = 0;
        for (const k of new Set([...Object.keys(old), ...Object.keys(row)])) {
          if (JSON.stringify(old[k]) === JSON.stringify(row[k])) continue;
          if (t === "products" && k === "stock") stockDelta = Number(row.stock) - Number(old.stock);
          else fields[k] = row[k] ?? null;
        }
        if (stockDelta || Object.keys(fields).length) out.push({ table: t, op: "patch", id: row.id, fields, stockDelta });
      }
    }
    for (const id of before.keys()) if (!kept.has(id)) out.push({ table: t, op: "delete", id });
  }
  return out;
}

function save(changes: Change[]) {
  saving++;
  queue = queue.then(async () => {
    try {
      const res = await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ changes }) });
      if (res.status === 401) return toLogin();
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? res.statusText);
    } catch (e) {
      toast.error(`Not saved: ${e instanceof Error ? e.message : e}. Reloading the latest data.`);
      version++;
    } finally {
      saving--;
    }
    if (!saving) load();
  });
}

// What the browser-only version saved, cleaned the same way it used to be on load.
function oldBrowserData(): Data | null {
  try {
    const saved = JSON.parse(localStorage.getItem(OLD_KEY) ?? "");
    const SAMPLE_IDS = ["1", "2", "3", "4"]; // the original sample products
    return {
      products: (saved.products ?? []).filter((p: Product) => !SAMPLE_IDS.includes(p.id)).map((p: Product) => ({ ...p, cost: p.cost ?? 0 })),
      invoices: (saved.invoices ?? []).filter((i: Invoice) => "payments" in i && i.items.every((x) => "pid" in x)),
      quotations: saved.quotations ?? [],
      gifts: saved.gifts ?? [],
    };
  } catch {
    return null;
  }
}

async function importOldData() {
  const data = oldBrowserData();
  if (!data) return;
  try {
    const res = await fetch("/api/data/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const out = (await res.json()) as { ok: boolean; reason?: string };
    if (!out.ok && res.status !== 409) return; // server problem: try again next time
    // Keep the old copy under another name rather than deleting it.
    localStorage.setItem(`${OLD_KEY}-${out.ok ? "imported" : "not-imported"}`, localStorage.getItem(OLD_KEY)!);
    localStorage.removeItem(OLD_KEY);
    if (out.ok) toast.success("Data saved in this browser was moved into the database.");
    else toast.warning(`This browser's old data was not moved into the database (${out.reason}). A copy is kept in the browser.`);
  } catch {}
}

if (typeof window !== "undefined" && location.pathname !== "/login") {
  importOldData().finally(load);
  window.addEventListener("focus", load);
  setInterval(load, 20_000);
}

export function update(fn: (s: State) => State) {
  const prev = state;
  const next = fn(prev);
  const changes = diff(prev, next);
  version++;
  emit(next);
  if (changes.length) save(changes);
}

export const useStore = () =>
  useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => state,
    () => empty,
  );
