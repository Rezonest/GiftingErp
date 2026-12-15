"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { round, update, useStore, type Quotation } from "@/lib/store";

const select = "h-9 w-full rounded-md border bg-transparent px-3 text-sm";
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="grid gap-1 text-sm text-muted-foreground">{label}{children}</label>
);
const init = { customer: "", phone: "", email: "", discount: 0, pct: false, gst: 18, validDays: 7 };

export default function NewQuotation() {
  const { products, quotations } = useStore();
  const router = useRouter();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [f, setF] = useState(init);
  const [q, setQ] = useState("");
  const set = (k: keyof typeof init, v: string | number | boolean) => setF((s) => ({ ...s, [k]: v }));

  const shown = products.filter((p) => (p.name + p.sku).toLowerCase().includes(q.toLowerCase()));
  const lines = products.filter((p) => cart[p.id]);
  const subtotal = lines.reduce((s, p) => s + p.price * cart[p.id], 0);
  const discount = round(Math.min(subtotal, f.pct ? (subtotal * f.discount) / 100 : f.discount));
  const gst = round(((subtotal - discount) * f.gst) / 100);
  const total = round(subtotal - discount + gst);

  const change = (id: string, d: number) =>
    setCart((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + d) }));

  function create() {
    if (!f.customer.trim()) return toast.error("Enter the customer's name");
    if (!lines.length) return toast.error("Add at least one product");
    const id = `QT-${Math.max(1000, ...quotations.map((x) => parseInt(x.id.replace(/\D/g, "")) || 0)) + 1}`;
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + f.validDays);
    const quote: Quotation = {
      id,
      date: new Date().toISOString(),
      validUntil: validUntil.toISOString(),
      customer: f.customer.trim(),
      phone: f.phone,
      email: f.email,
      items: lines.map((p) => ({ pid: p.id, name: p.name, qty: cart[p.id], price: p.price })),
      subtotal,
      discount,
      gstRate: f.gst,
      gst,
      total,
    };
    update((s) => ({ ...s, quotations: [quote, ...s.quotations] }));
    toast.success(`${id} created`);
    router.push(`/quotations/${id}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" asChild><Link href="/quotations"><ArrowLeft /> Back</Link></Button>
        <h1 className="text-2xl font-bold tracking-tight">New quotation</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          <Input placeholder="Search products or SKU…" value={q} onChange={(e) => setQ(e.target.value)} className="bg-white" />
          <div className="grid gap-3 sm:grid-cols-2">
            {shown.map((p) => (
              <Card key={p.id} className={!p.price ? "opacity-50" : ""}>
                <CardContent className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-sm text-muted-foreground">{p.price > 0 ? `₹${p.price}` : "Price not set"} · {p.stock} in stock</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="icon" variant="outline" onClick={() => change(p.id, -1)}><Minus /></Button>
                    <span className="w-5 text-center">{cart[p.id] ?? 0}</span>
                    <Button size="icon" variant="outline" disabled={!p.price} onClick={() => change(p.id, 1)}><Plus /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {shown.length === 0 && <p className="text-sm text-muted-foreground">No products match.</p>}
          </div>
        </div>

        <Card className="h-fit lg:sticky lg:top-8">
          <CardHeader><CardTitle>Quotation</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {lines.map((p) => (
              <div key={p.id} className="flex justify-between text-sm">
                <span>{p.name} × {cart[p.id]}</span><span>₹{p.price * cart[p.id]}</span>
              </div>
            ))}
            {!lines.length && <p className="text-sm text-muted-foreground">Add products from the list.</p>}

            <div className="grid gap-2 border-t pt-3">
              <Input placeholder="Customer name *" value={f.customer} onChange={(e) => set("customer", e.target.value)} />
              <Input placeholder="WhatsApp number" value={f.phone} onChange={(e) => set("phone", e.target.value)} />
              <Input placeholder="Email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="Discount">
                  <div className="flex gap-2">
                    <Input type="number" min={0} value={f.discount} onChange={(e) => set("discount", +e.target.value)} />
                    <select className={`${select} w-20`} value={f.pct ? "%" : "₹"} onChange={(e) => set("pct", e.target.value === "%")}>
                      <option>₹</option><option>%</option>
                    </select>
                  </div>
                </Field>
                <Field label="GST">
                  <select className={select} value={f.gst} onChange={(e) => set("gst", +e.target.value)}>
                    {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Valid for (days)">
                <Input type="number" min={1} value={f.validDays} onChange={(e) => set("validDays", +e.target.value)} />
              </Field>
            </div>

            <div className="space-y-1 border-t pt-3 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>₹{subtotal}</span></div>
              {discount > 0 && <div className="flex justify-between"><span>Discount</span><span>−₹{discount}</span></div>}
              <div className="flex justify-between"><span>GST</span><span>₹{gst}</span></div>
              <div className="flex justify-between pt-1 text-lg font-semibold"><span>Total</span><span>₹{total}</span></div>
            </div>
            <Button className="w-full" disabled={!lines.length} onClick={create}>Create quotation</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
