"use client";
import { Fragment, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { inListOrder, update, useStore, type Product } from "@/lib/store";
import { ColumnHead, SectionRow, useColumnTable, type Col } from "@/components/column-table";

const productCols: Col<Product>[] = [
  { key: "srNo", label: "Sr. No.", value: (p) => p.srNo ?? 1e9 },
  { key: "category", label: "Category", value: (p) => p.category ?? "", filter: true },
  { key: "name", label: "Item", value: (p) => p.name },
  { key: "variant", label: "Variant", value: (p) => p.variant ?? "", filter: true },
  { key: "sku", label: "SKU", value: (p) => p.sku },
  { key: "price", label: "Price", value: (p) => p.price },
  { key: "stock", label: "Stock", value: (p) => p.stock },
];

const fields = [["name", "Name"], ["sku", "SKU"], ["price", "Selling price (₹)"], ["cost", "Cost price (₹)"], ["stock", "Stock"], ["min", "Low-stock alert at"]] as const;
const money = (name: string) => name === "price" || name === "cost";

function ProductFields({ p }: { p?: Product }) {
  return fields.map(([name, label]) => {
    if (p && name === "stock") return null;
    return (
      <Input
        key={name}
        name={name}
        placeholder={label}
        required
        type={name === "name" || name === "sku" ? "text" : "number"}
        min={0}
        step={money(name) ? "0.01" : undefined}
        defaultValue={p ? String(p[name]) : undefined}
      />
    );
  });
}

export default function Products() {
  const { products, role } = useStore();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [adj, setAdj] = useState<Product | null>(null);
  const [edit, setEdit] = useState<Product | null>(null);
  const shown = products.filter((p) => (p.name + p.sku).toLowerCase().includes(q.toLowerCase()));
  const table = useColumnTable(inListOrder(shown), productCols);

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    update((s) => ({
      ...s,
      products: [
        ...s.products,
        { id: crypto.randomUUID(), name: f.name, sku: f.sku, price: +f.price, cost: +f.cost, stock: +f.stock, min: +f.min, priceUpdated: new Date().toISOString() },
      ],
    }));
    toast.success(`${f.name} added`);
    setOpen(false);
  }

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const cur = edit!;
    const priceChanged = +f.price !== cur.price || +f.cost !== cur.cost;
    update((s) => ({
      ...s,
      products: s.products.map((p) =>
        p.id === cur.id
          ? {
              ...p,
              name: f.name,
              sku: f.sku,
              price: +f.price,
              cost: +f.cost,
              min: +f.min,
              priceUpdated: priceChanged ? new Date().toISOString() : p.priceUpdated,
            }
          : p,
      ),
    }));
    toast.success(`${f.name} updated`);
    setEdit(null);
  }

  function adjust(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const stock = +new FormData(e.currentTarget).get("stock")!;
    update((s) => ({ ...s, products: s.products.map((p) => (p.id === adj!.id ? { ...p, stock } : p)) }));
    toast.success(`${adj!.name} stock set to ${stock}`);
    setAdj(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Products</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button><Plus /> Add product</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New product</DialogTitle></DialogHeader>
            <form onSubmit={add} className="space-y-3">
              <ProductFields />
              <Button className="w-full">Save</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <Input placeholder="Search name or SKU…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
      <Table>
        <TableHeader>
          <TableRow>
            {productCols.map((c) => <ColumnHead key={c.key} col={c} table={table} />)}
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
                  colSpan={role === "admin" ? 8 : 7}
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
                  <Badge variant="secondary">Price not set</Badge>
                )}
              </TableCell>
              <TableCell>
                <Badge variant={p.stock === 0 ? "destructive" : p.stock <= p.min ? "secondary" : "outline"}>{p.stock}</Badge>
              </TableCell>
              {role === "admin" && (
                <TableCell className="space-x-2 text-right">
                  <Button size="sm" variant="outline" onClick={() => setEdit(p)}>Edit</Button>
                  <Button size="sm" variant="outline" onClick={() => setAdj(p)}>Adjust stock</Button>
                </TableCell>
              )}
            </TableRow>
            </Fragment>
          ))}
        </TableBody>
      </Table>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit product · {edit?.name}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <ProductFields p={edit ?? undefined} />
            <p className="text-xs text-muted-foreground">Changing a price updates its “as of” date. Existing invoices and quotations keep the price they were made with.</p>
            <Button className="w-full">Save changes</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!adj} onOpenChange={(o) => !o && setAdj(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Adjust stock · {adj?.name}</DialogTitle></DialogHeader>
          <form onSubmit={adjust} className="space-y-3">
            <Input key={adj?.id} name="stock" type="number" min={0} defaultValue={adj?.stock} required />
            <Button className="w-full">Update stock</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
