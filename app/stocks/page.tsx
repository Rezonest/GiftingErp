"use client";
import { Fragment, useMemo, useState } from "react";
import { IndianRupee, PackagePlus } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ReceiveStock } from "@/components/receive-stock";
import { EditPrice } from "@/components/edit-price";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { inListOrder, round, useStore, type Product } from "@/lib/store";
import { ColumnHead, SectionRow, useColumnTable, type Col } from "@/components/column-table";

const level = (p: Product) => (p.stock === 0 ? "Out" : p.stock <= p.min ? "Low" : "OK");

export default function Stocks() {
  const { products, invoices, role } = useStore();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const [recv, setRecv] = useState<Product | null>(null);
  const [priced, setPriced] = useState<Product | null>(null);

  const sold = useMemo(() => {
    const s: Record<string, number> = {};
    invoices.filter((i) => !i.cancelled).forEach((i) => i.items.forEach((x) => (s[x.pid] = (s[x.pid] ?? 0) + x.qty)));
    return s;
  }, [invoices]);

  const units = products.reduce((s, p) => s + p.stock, 0);
  const costValue = round(products.reduce((s, p) => s + p.stock * p.cost, 0));
  const retailValue = round(products.reduce((s, p) => s + p.stock * p.price, 0));
  const low = products.filter((p) => level(p) === "Low").length;
  const out = products.filter((p) => level(p) === "Out").length;

  const shown = products
    .filter((p) => (p.name + p.sku).toLowerCase().includes(q.toLowerCase()))
    .filter((p) => tab === "all" || (tab === "low" ? level(p) !== "OK" : level(p) === "OK"));

  const cols: Col<Product>[] = useMemo(() => [
    { key: "srNo", label: "Sr. No.", value: (p) => p.srNo ?? 1e9 },
    { key: "category", label: "Category", value: (p) => p.category ?? "", filter: true },
    { key: "name", label: "Product", value: (p) => p.name },
    { key: "variant", label: "Variant", value: (p) => p.variant ?? "", filter: true },
    { key: "sku", label: "SKU", value: (p) => p.sku },
    { key: "price", label: "Price", value: (p) => p.price },
    { key: "cost", label: "Cost", value: (p) => p.cost },
    { key: "stock", label: "In stock", value: (p) => p.stock },
    { key: "min", label: "Alert at", value: (p) => p.min },
    { key: "sold", label: "Sold", value: (p) => sold[p.id] ?? 0 },
    { key: "value", label: "Value (cost)", value: (p) => round(p.stock * p.cost) },
    { key: "status", label: "Status", value: (p) => ({ OK: "In stock", Low: "Low stock", Out: "Out of stock" })[level(p)], filter: true },
  ], [sold]);
  const table = useColumnTable(inListOrder(shown), cols);

  const stats: [string, string | number, string?][] = [
    ["Total units", units],
    ["Stock value (cost)", `₹${costValue}`],
    ["Stock value (retail)", `₹${retailValue}`],
    ["Low / out of stock", `${low} / ${out}`, "/stocks/low"],
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Stocks</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, href]) => {
          const card = (
            <Card className={href ? "h-full transition-colors hover:bg-muted" : ""}>
              <CardContent>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-xl font-semibold">{value}</p>
                {href && <p className="text-xs text-muted-foreground">View items →</p>}
              </CardContent>
            </Card>
          );
          return href ? <Link key={label} href={href}>{card}</Link> : <div key={label}>{card}</div>;
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input placeholder="Search name or SKU…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="low">Needs restock ({low + out})</TabsTrigger>
            <TabsTrigger value="ok">In stock</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            {cols.map((c) => <ColumnHead key={c.key} col={c} table={table} />)}
            {role === "admin" && <TableHead />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {table.rows.map((p, i, all) => (
            <Fragment key={p.id}>
            {table.isDefault && p.section && p.section !== all[i - 1]?.section && (
                <SectionRow
                  title={p.section}
                  items={all.filter((r) => r.section === p.section)}
                  colSpan={role === "admin" ? 13 : 12}
                />
              )}
            <TableRow>
              <TableCell className="text-muted-foreground">{p.srNo ?? "—"}</TableCell>
              <TableCell>{p.category ?? "—"}</TableCell>
              <TableCell className="font-medium">
                {p.name}
                {p.notes && <p className="text-xs font-normal text-muted-foreground">{p.notes}</p>}
              </TableCell>
              <TableCell>{p.variant ?? "—"}</TableCell>
              <TableCell>{p.sku}</TableCell>
              <TableCell>
                {p.price > 0 ? (
                  <>
                    ₹{p.price}
                    {p.priceUpdated && <p className="text-xs text-muted-foreground">as of {new Date(p.priceUpdated).toLocaleDateString("en-GB")}</p>}
                  </>
                ) : (
                  <Badge variant="secondary">Not set</Badge>
                )}
              </TableCell>
              <TableCell>₹{p.cost}</TableCell>
              <TableCell>{p.stock}</TableCell>
              <TableCell>{p.min}</TableCell>
              <TableCell>{sold[p.id] ?? 0}</TableCell>
              <TableCell>₹{round(p.stock * p.cost)}</TableCell>
              <TableCell><Badge variant={level(p) === "Out" ? "destructive" : level(p) === "Low" ? "secondary" : "outline"}>{level(p) === "OK" ? "In stock" : level(p) === "Low" ? "Low stock" : "Out of stock"}</Badge></TableCell>
              {role === "admin" && (
                <TableCell className="space-x-2 whitespace-nowrap text-right">
                  <Button size="sm" variant="outline" onClick={() => setPriced(p)}><IndianRupee /> Edit price</Button>
                  <Button size="sm" variant="outline" onClick={() => setRecv(p)}><PackagePlus /> Receive stock</Button>
                </TableCell>
              )}
            </TableRow>
            </Fragment>
          ))}
          {table.rows.length === 0 && <TableRow><TableCell colSpan={13} className="text-center text-muted-foreground">No products match.</TableCell></TableRow>}
        </TableBody>
      </Table>
      <ReceiveStock product={recv} onClose={() => setRecv(null)} />
      <EditPrice product={priced} onClose={() => setPriced(null)} />
    </div>
  );
}
