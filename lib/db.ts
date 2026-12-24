import "server-only";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SEED_PRODUCTS } from "./inventory-seed";
import type { Gift, Invoice, Product, Quotation } from "./store";

// The whole shop lives in one SQLite file. DATABASE_PATH moves it (on the VPS, e.g. /var/lib/gifting-erp/erp.db).
const FILE = resolve(process.env.DATABASE_PATH ?? "data/gifting-erp.db");

export type Data = { products: Product[]; invoices: Invoice[]; quotations: Quotation[]; gifts: Gift[] };
export type Table = keyof Data;
export type Change =
  | { table: Table; op: "insert"; row: Record<string, unknown> }
  // Only the fields that changed. A product's stock comes as stockDelta, so two people selling at once both count.
  | { table: Table; op: "patch"; id: string; fields: Record<string, unknown>; stockDelta?: number }
  | { table: Table; op: "delete"; id: string };

// Each table: [app field, SQL column, kind]. "json" columns hold nested lists (bill lines, payments).
type Kind = "text" | "num" | "json";
const COLS: Record<Table, [string, string, Kind][]> = {
  products: [
    ["id", "id", "text"], ["name", "name", "text"], ["sku", "sku", "text"], ["price", "price", "num"], ["cost", "cost", "num"],
    ["stock", "stock", "num"], ["min", "min", "num"], ["photo", "photo", "text"], ["priceUpdated", "price_updated", "text"],
    ["srNo", "sr_no", "num"], ["category", "category", "text"], ["variant", "variant", "text"], ["status", "status", "text"],
    ["notes", "notes", "text"], ["section", "section", "text"],
  ],
  invoices: [
    ["id", "id", "text"], ["date", "date", "text"], ["customer", "customer", "text"], ["phone", "phone", "text"], ["email", "email", "text"],
    ["items", "items", "json"], ["subtotal", "subtotal", "num"], ["discount", "discount", "num"], ["gstRate", "gst_rate", "num"],
    ["gst", "gst", "num"], ["total", "total", "num"], ["paid", "paid", "num"], ["payments", "payments", "json"], ["cancelled", "cancelled", "json"],
  ],
  quotations: [
    ["id", "id", "text"], ["date", "date", "text"], ["validUntil", "valid_until", "text"], ["customer", "customer", "text"],
    ["phone", "phone", "text"], ["email", "email", "text"], ["items", "items", "json"], ["subtotal", "subtotal", "num"],
    ["discount", "discount", "num"], ["gstRate", "gst_rate", "num"], ["gst", "gst", "num"], ["total", "total", "num"], ["invoiceId", "invoice_id", "text"],
  ],
  gifts: [
    ["id", "id", "text"], ["date", "date", "text"], ["pid", "pid", "text"], ["name", "name", "text"], ["qty", "qty", "num"],
    ["cost", "cost", "num"], ["reason", "reason", "text"], ["note", "note", "text"],
  ],
};
// Products keep the order they were added (the list sorts them); bills, quotations and gifts show newest first.
const ORDER: Record<Table, string> = { products: "rowid", invoices: "rowid DESC", quotations: "rowid DESC", gifts: "rowid DESC" };
const TABLES = Object.keys(COLS) as Table[];

const g = globalThis as unknown as { erpDb?: DatabaseSync };

function open() {
  mkdirSync(dirname(FILE), { recursive: true });
  const db = new DatabaseSync(FILE);
  // WAL lets the app read while it writes, and is what Litestream backs up.
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
  return db;
}

// Creates any missing tables and applies the stock list. Runs once each time this code loads,
// so a new table added here appears even on a connection that was already open.
function prepare(db: DatabaseSync) {
  for (const t of TABLES) {
    const cols = COLS[t].map(([, c, k]) => `${c} ${c === "id" ? "TEXT PRIMARY KEY" : k === "num" ? "REAL" : "TEXT"}`);
    db.exec(`CREATE TABLE IF NOT EXISTS ${t} (${cols.join(", ")})`);
  }
  db.exec("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)");
  // Logins (lib/auth.ts). Sessions store only a hash of the cookie's token.
  db.exec(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'staff')), password_hash TEXT NOT NULL, created TEXT NOT NULL)`);
  db.exec(`CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires TEXT NOT NULL)`);
  tx(db, () => syncSeed(db));
}

// The stock list owns name, category, variant, status, notes and section; prices, cost, stock, SKU and alert level
// are the shop's own. New products in the stock list are added. Same rule the browser version used.
function syncSeed(db: DatabaseSync) {
  const has = db.prepare("SELECT 1 FROM products WHERE id = ?");
  const owned = db.prepare(
    "UPDATE products SET name = ?, sr_no = ?, category = ?, variant = ?, status = ?, notes = ?, section = ? WHERE id = ?",
  );
  for (const p of SEED_PRODUCTS) {
    if (has.get(p.id)) {
      owned.run(p.name, p.srNo ?? null, p.category ?? null, p.variant ?? null, p.status ?? null, p.notes ?? null, p.section ?? null, p.id);
    } else insertRow(db, "products", p);
  }
}

function tx<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

const toSql = (k: Kind, v: unknown) => (v === undefined || v === null ? null : k === "json" ? JSON.stringify(v) : k === "num" ? Number(v) : String(v));

function insertRow(db: DatabaseSync, t: Table, row: Record<string, unknown>, orIgnore = false) {
  const cols = COLS[t];
  if (typeof row.id !== "string" || !row.id) throw new Error(`${t}: row without id`);
  db.prepare(`INSERT ${orIgnore ? "OR IGNORE " : ""}INTO ${t} (${cols.map((c) => c[1]).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`).run(
    ...cols.map(([f, , k]) => toSql(k, row[f])),
  );
}

function fromRow(t: Table, r: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [f, c, k] of COLS[t]) {
    const v = r[c];
    if (v === null || v === undefined) continue; // optional fields stay absent, as the app expects
    out[f] = k === "json" ? JSON.parse(v as string) : v;
  }
  return out;
}

let prepared = false;

export function db() {
  const d = (g.erpDb ??= open());
  if (!prepared) {
    prepare(d);
    prepared = true;
  }
  return d;
}

export function readAll(): Data {
  const d = db();
  const all = {} as Record<Table, unknown[]>;
  for (const t of TABLES) {
    all[t] = (d.prepare(`SELECT * FROM ${t} ORDER BY ${ORDER[t]}`).all() as Record<string, unknown>[]).map((r) => fromRow(t, r));
  }
  return all as Data;
}

// What staff may do, matching the buttons the app shows them: make bills, take payments, make quotations,
// give gifts and add products, which take stock out. Editing prices, receiving or adjusting stock,
// cancelling bills and deleting anything is for admins.
function staffMay(ch: Change) {
  if (ch.op === "delete") return false;
  if (ch.op === "insert") return true;
  const fields = Object.keys(ch.fields);
  if (ch.table === "products") return fields.length === 0 && (ch.stockDelta ?? 0) < 0;
  if (ch.table === "invoices") return fields.every((f) => f === "paid" || f === "payments");
  if (ch.table === "quotations") return fields.every((f) => f === "invoiceId");
  return false;
}

export function apply(changes: Change[], role: "admin" | "staff") {
  const d = db();
  tx(d, () => {
    for (const ch of changes) {
      if (!TABLES.includes(ch.table)) throw new Error(`Unknown table ${ch.table}`);
      if (role !== "admin" && !staffMay(ch)) throw new Error("Only an admin can do that");
      if (ch.op === "insert") insertRow(d, ch.table, ch.row);
      else if (ch.op === "delete") d.prepare(`DELETE FROM ${ch.table} WHERE id = ?`).run(ch.id);
      else {
        // Only known columns get into the SQL; everything else is ignored.
        const set = COLS[ch.table].filter(([f]) => f !== "id" && f in ch.fields);
        const parts = set.map(([, c]) => `${c} = ?`);
        const vals = set.map(([f, , k]) => toSql(k, ch.fields[f]));
        if (ch.table === "products" && ch.stockDelta) {
          parts.push("stock = stock + ?");
          vals.push(Number(ch.stockDelta));
        }
        if (parts.length) d.prepare(`UPDATE ${ch.table} SET ${parts.join(", ")} WHERE id = ?`).run(...vals, ch.id);
      }
    }
  });
}

// One-time move of the data a browser saved before the database existed.
// Allowed only while the database has no bills, quotations or gifts and nothing was imported yet,
// so an old browser can never overwrite real data.
export function importOnce(data: Data): { ok: boolean; reason?: string } {
  const d = db();
  return tx(d, () => {
    if (d.prepare("SELECT 1 FROM meta WHERE key = 'imported'").get()) return { ok: false, reason: "already imported" };
    const used = ["invoices", "quotations", "gifts"].some((t) => d.prepare(`SELECT 1 FROM ${t} LIMIT 1`).get());
    if (used) return { ok: false, reason: "database already has bills, quotations or gifts" };
    for (const p of data.products ?? []) {
      d.prepare("DELETE FROM products WHERE id = ?").run(p.id);
      insertRow(d, "products", p);
    }
    // Oldest first, so the newest ends up on top.
    for (const t of ["invoices", "quotations", "gifts"] as const) {
      for (const row of [...(data[t] ?? [])].reverse()) insertRow(d, t, row, true);
    }
    syncSeed(d); // the stock list's own fields win over what the browser had
    d.prepare("INSERT INTO meta (key, value) VALUES ('imported', ?)").run(new Date().toISOString());
    return { ok: true };
  });
}
