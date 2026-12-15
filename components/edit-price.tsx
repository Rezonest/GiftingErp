"use client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { update, type Product } from "@/lib/store";

export function EditPrice({ product: p, onClose }: { product: Product | null; onClose: () => void }) {
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const price = +d.get("price")!;
    const cost = +d.get("cost")!;
    const changed = price !== p!.price || cost !== p!.cost;
    update((s) => ({
      ...s,
      products: s.products.map((x) =>
        x.id === p!.id ? { ...x, price, cost, priceUpdated: changed ? new Date().toISOString() : x.priceUpdated } : x,
      ),
    }));
    toast.success(`${p!.name} price set to ₹${price}`);
    onClose();
  }

  return (
    <Dialog open={!!p} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit price · {p?.name}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm text-muted-foreground">
              Selling price (₹)
              <Input key={`price-${p?.id}`} name="price" type="number" min={0} step="0.01" defaultValue={p?.price} required />
            </label>
            <label className="grid gap-1 text-sm text-muted-foreground">
              Cost price (₹)
              <Input key={`cost-${p?.id}`} name="cost" type="number" min={0} step="0.01" defaultValue={p?.cost} required />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            Changing a price updates its “as of” date. Past invoices and quotations keep the price they were made with.
          </p>
          <Button className="w-full">Save price</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
