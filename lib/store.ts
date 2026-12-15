"use client";
import { useSyncExternalStore } from "react";
import { MAIN, S1, S2, SEED_PRODUCTS } from "./inventory-seed";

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
type State = { products: Product[]; invoices: Invoice[]; quotations: Quotation[]; gifts: Gift[]; role: "admin" | "staff" };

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

const KEY = "gifting-erp";
const seed: State = {
  products: SEED_PRODUCTS,
  invoices: [],
  quotations: [],
  gifts: [],
  role: "admin",
};

let state: State = seed;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "");
    // Drop the original sample products (ids "1"–"4"). Real products use UUIDs or the inv-/idol-/cal- ids.
    const SAMPLE_IDS = ["1", "2", "3", "4"];
    // The stock list owns the name, category, variant, status, notes and section.
    // Prices, cost, stock, SKU and alert level stay as they were saved in this browser.
    const seedById = new Map(SEED_PRODUCTS.map((p) => [p.id, p]));
    const savedProducts: Product[] = saved.products
      .filter((p: Product) => !SAMPLE_IDS.includes(p.id))
      .map((p: Product) => {
        const s = seedById.get(p.id);
        return s
          ? { ...p, cost: p.cost ?? 0, name: s.name, srNo: s.srNo, category: s.category, variant: s.variant, status: s.status, notes: s.notes, section: s.section }
          : { ...p, cost: p.cost ?? 0 };
      });
    state = {
      ...seed,
      ...saved,
      // Keep what is already saved in this browser, and add any seed products it doesn't have yet.
      products: [...savedProducts, ...SEED_PRODUCTS.filter((p) => !savedProducts.some((s) => s.id === p.id))],
      invoices: saved.invoices.filter((i: Invoice) => "payments" in i && i.items.every((x) => "pid" in x)),
      quotations: saved.quotations ?? [],
    };
  } catch {}
}

export function update(fn: (s: State) => State) {
  state = fn(state);
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

export const useStore = () =>
  useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => state,
    () => seed,
  );
