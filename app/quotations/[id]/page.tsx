"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, FileCheck, MessageCircle, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ADDRESS, BILL_EMAIL, CONTACT, SHOP, emailInvoice, words } from "@/lib/invoice";
import { quoteStatus, round, update, useStore, type Invoice, type Quotation } from "@/lib/store";

const inr = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const d = (s: string) => new Date(s).toLocaleDateString("en-GB");

export default function QuotationView() {
  const { id } = useParams<{ id: string }>();
  const { quotations, products, invoices } = useStore();
  const router = useRouter();
  const [converting, setConverting] = useState(false);
  const found = quotations.find((x) => x.id === id);
  if (!found) return <p className="text-muted-foreground">Quotation not found.</p>;
  const q: Quotation = found;

  const status = quoteStatus(q);
  const taxable = round(q.subtotal - q.discount);

  const text = [
    `*${SHOP}* — Quotation ${q.id}`,
    `Hi ${q.customer}, here is your quotation 🎁`,
    "",
    ...q.items.map((x) => `• ${x.name} × ${x.qty} = ₹${x.price * x.qty}`),
    "",
    q.discount ? `Discount: -₹${q.discount}` : "",
    `GST ${q.gstRate}%: ₹${q.gst}`,
    `*Total: ₹${q.total}*`,
    `Valid until ${d(q.validUntil)}`,
  ].filter((l, n, a) => l || a[n - 1]).join("\n");
  const digits = q.phone.replace(/\D/g, "");
  const wa = `https://wa.me/${digits.length === 10 ? "91" + digits : digits}?text=${encodeURIComponent(text)}`;

  async function convert() {
    const short = q.items.find((x) => (products.find((p) => p.id === x.pid)?.stock ?? 0) < x.qty);
    if (short) return toast.error(`Not enough stock for ${short.name}`);
    setConverting(true);
    const invId = `INV-${Math.max(1000, ...invoices.map((x) => parseInt(x.id.replace(/\D/g, "")) || 0)) + 1}`;
    const inv: Invoice = {
      id: invId, date: new Date().toISOString(), customer: q.customer, phone: q.phone, email: q.email,
      items: q.items, subtotal: q.subtotal, discount: q.discount, gstRate: q.gstRate, gst: q.gst, total: q.total,
      paid: 0, payments: [],
    };
    update((s) => ({
      ...s,
      products: s.products.map((p) => {
        const line = q.items.find((x) => x.pid === p.id);
        return line ? { ...p, stock: p.stock - line.qty } : p;
      }),
      invoices: [inv, ...s.invoices],
      quotations: s.quotations.map((x) => (x.id === q.id ? { ...x, invoiceId: invId } : x)),
    }));
    const err = await emailInvoice(inv);
    setConverting(false);
    if (err) toast.error(`${invId} created, but email failed: ${err}`);
    else toast.success(`${invId} created and emailed to ${BILL_EMAIL}`);
    router.push(`/billing/${invId}`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button variant="ghost" asChild><Link href="/quotations"><ArrowLeft /> Back</Link></Button>
        <Button variant="outline" onClick={() => window.print()}><Printer /> Print</Button>
        <Button variant="outline" asChild><a href={wa} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a></Button>
        {status === "Open" && (
          <Button disabled={converting} onClick={convert}><FileCheck /> {converting ? "Creating bill…" : "Convert to invoice"}</Button>
        )}
        {q.invoiceId && <Button variant="outline" asChild><Link href={`/billing/${q.invoiceId}`}>View {q.invoiceId}</Link></Button>}
      </div>

      <div className="relative overflow-hidden rounded-lg border bg-white text-[13px] text-slate-900 shadow-sm print:rounded-none print:border-0 print:shadow-none [print-color-adjust:exact]">
        <div className="flex items-center justify-between gap-4 bg-blue-900 px-6 py-5 text-white">
          <div>
            <p className="text-lg font-bold leading-tight">{SHOP}</p>
            <p className="text-xs text-blue-100">{CONTACT.web} · {CONTACT.phone}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold tracking-wide">QUOTATION</p>
            <p className="text-xs text-blue-100">Not a tax invoice</p>
          </div>
        </div>
        <div className="h-1 bg-amber-400" />

        <div className="grid gap-4 p-6 sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Prepared by</p>
            <p className="mt-1 font-semibold">{SHOP}</p>
            <p className="text-slate-600">{ADDRESS}</p>
            <p className="text-slate-600">{CONTACT.email}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Quoted to</p>
            <p className="mt-1 font-semibold">{q.customer}</p>
            {q.phone && <p className="text-slate-600">{q.phone}</p>}
            {q.email && <p className="text-slate-600">{q.email}</p>}
          </div>
          <div className="space-y-1 sm:text-right">
            <p><span className="text-slate-500">Quote No:</span> <b>{q.id}</b></p>
            <p><span className="text-slate-500">Date:</span> <b>{d(q.date)}</b></p>
            <p><span className="text-slate-500">Valid until:</span> <b>{d(q.validUntil)}</b></p>
            <span className="inline-block rounded-full bg-slate-500 px-3 py-0.5 text-xs font-bold text-white">{status.toUpperCase()}</span>
          </div>
        </div>

        <div className="overflow-x-auto px-6">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-100 text-[11px] uppercase tracking-wide text-slate-600 [&>th]:px-2 [&>th]:py-2 [&>th]:text-right">
                <th className="!text-left">#</th><th className="!text-left">Item</th><th>Qty</th><th>Rate</th><th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {q.items.map((x, n) => (
                <tr key={x.pid} className="border-b [&>td]:px-2 [&>td]:py-2.5 [&>td]:text-right">
                  <td className="!text-left text-slate-500">{n + 1}</td><td className="!text-left font-medium">{x.name}</td>
                  <td>{x.qty}</td><td>{inr(x.price)}</td><td className="font-semibold">{inr(x.price * x.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-[1fr_260px]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Amount in words</p>
            <p className="font-medium">{words(q.total)}</p>
          </div>
          <div className="space-y-1.5 self-start rounded-lg bg-slate-50 p-4">
            <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span>₹{inr(q.subtotal)}</span></div>
            {q.discount > 0 && <div className="flex justify-between"><span className="text-slate-600">Discount</span><span>−₹{inr(q.discount)}</span></div>}
            <div className="flex justify-between"><span className="text-slate-600">Taxable value</span><span>₹{inr(taxable)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">CGST {q.gstRate / 2}%</span><span>₹{inr(q.gst / 2)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">SGST {q.gstRate / 2}%</span><span>₹{inr(q.gst / 2)}</span></div>
            <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-bold text-blue-900"><span>Total</span><span>₹{inr(q.total)}</span></div>
          </div>
        </div>

        <div className="border-t px-6 py-5 text-[11px] text-slate-500">
          <p className="font-semibold text-slate-700">Terms</p>
          <p>1. Prices are valid until {d(q.validUntil)} and may change after that date.</p>
          <p>2. This quotation is not a tax invoice; an invoice is issued on confirmation of order.</p>
          <p>3. Stock is reserved only once the quotation is converted to an invoice.</p>
        </div>
        <div className="bg-blue-900 py-2 text-center text-xs text-blue-100">Thank you for considering us! 🎁</div>
      </div>
    </div>
  );
}
