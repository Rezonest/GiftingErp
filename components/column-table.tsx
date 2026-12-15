"use client";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";

// A column for a sortable/filterable table. `value` feeds sorting and filtering; `filter` adds the value checklist.
export type Col<T> = { key: string; label: string; value: (r: T) => string | number; filter?: boolean };
type Sort = { key: string; dir: "asc" | "desc" } | null;

export function useColumnTable<T>(rows: T[], cols: Col<T>[]) {
  const [sort, setSort] = useState<Sort>(null);
  const [filters, setFilters] = useState<Record<string, string[]>>({});

  const processed = useMemo(() => {
    const active = Object.entries(filters).filter(([, v]) => v.length > 0);
    const col = (k: string) => cols.find((c) => c.key === k)!;
    let out = rows.filter((r) => active.every(([k, vals]) => vals.includes(String(col(k).value(r)))));
    if (sort) {
      const c = col(sort.key);
      out = [...out].sort((a, b) => {
        const x = c.value(a), y = c.value(b);
        const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
        return sort.dir === "asc" ? r : -r;
      });
    }
    return out;
  }, [rows, cols, sort, filters]);

  const isDefault = !sort && Object.values(filters).every((v) => v.length === 0);
  return { rows: processed, all: rows, cols, sort, setSort, filters, setFilters, isDefault };
}

export type ColumnTable<T> = ReturnType<typeof useColumnTable<T>>;

export function ColumnHead<T>({ col, table }: { col: Col<T>; table: ColumnTable<T> }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const active = table.sort?.key === col.key;
  const selected = table.filters[col.key] ?? [];
  const isNumber = table.all.length > 0 && typeof col.value(table.all[0]) === "number";
  const values = useMemo(
    () => [...new Set(table.all.map((r) => String(col.value(r))))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [table.all, col],
  );
  const shownVals = selected.length ? selected : values;

  function toggle(v: string) {
    const next = shownVals.includes(v) ? shownVals.filter((x) => x !== v) : [...shownVals, v];
    table.setFilters((f) => ({ ...f, [col.key]: next.length === values.length ? [] : next }));
  }

  return (
    <TableHead className="whitespace-nowrap">
      <button
        type="button"
        className="inline-flex items-center gap-1 font-medium hover:text-foreground"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ top: r.bottom + 4, left: r.left });
          setOpen((o) => !o);
        }}
      >
        {col.label}
        {active && (table.sort!.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
        {selected.length > 0 && <span className="size-1.5 rounded-full bg-primary" />}
        <ChevronDown className="size-3.5 opacity-60" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="fixed z-50 w-56 rounded-lg border bg-white p-2 text-sm font-normal text-foreground shadow-lg"
            style={{ top: pos.top, left: pos.left }}
          >
            <button className="block w-full rounded px-2 py-1.5 text-left hover:bg-muted" onClick={() => { table.setSort({ key: col.key, dir: "asc" }); setOpen(false); }}>
              {isNumber ? "Smallest → largest" : "Sort A → Z"}
            </button>
            <button className="block w-full rounded px-2 py-1.5 text-left hover:bg-muted" onClick={() => { table.setSort({ key: col.key, dir: "desc" }); setOpen(false); }}>
              {isNumber ? "Largest → smallest" : "Sort Z → A"}
            </button>
            {active && (
              <button className="block w-full rounded px-2 py-1.5 text-left text-muted-foreground hover:bg-muted" onClick={() => { table.setSort(null); setOpen(false); }}>
                Clear sort
              </button>
            )}
            {col.filter && (
              <>
                <div className="my-2 border-t" />
                <div className="flex items-center justify-between px-2 pb-1 text-xs text-muted-foreground">
                  <span>Filter</span>
                  {selected.length > 0 && (
                    <button className="hover:text-foreground" onClick={() => table.setFilters((f) => ({ ...f, [col.key]: [] }))}>Clear</button>
                  )}
                </div>
                <div className="max-h-56 overflow-y-auto">
                  {values.map((v) => (
                    <label key={v} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-muted">
                      <input type="checkbox" checked={shownVals.includes(v)} onChange={() => toggle(v)} />
                      <span>{v || "(blank)"}</span>
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </TableHead>
  );
}

// A full-width heading that starts a section of the stock list, with its item and unit counts.
export function SectionRow({ title, items, colSpan }: { title: string; items: { stock: number }[]; colSpan: number }) {
  const units = items.reduce((s, p) => s + p.stock, 0);
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="border-t-2 border-slate-200 bg-slate-50 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-base font-semibold text-slate-900">{title}</span>
          <span className="text-xs text-muted-foreground">{items.length} items · {units} units</span>
        </div>
      </TableCell>
    </TableRow>
  );
}
