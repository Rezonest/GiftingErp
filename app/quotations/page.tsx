"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { quoteStatus, useStore } from "@/lib/store";

const d = (s: string) => new Date(s).toLocaleDateString("en-GB");

export default function Quotations() {
  const { quotations } = useStore();
  const router = useRouter();
  const sorted = [...quotations].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Quotations</h1>
        <Button asChild><Link href="/quotations/new"><Plus /> New quotation</Link></Button>
      </div>
      <div className="glass overflow-hidden rounded-2xl p-1">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Quote</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Total</TableHead><TableHead>Valid until</TableHead><TableHead>Status</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((q) => {
              const status = quoteStatus(q);
              return (
                <TableRow key={q.id} className="cursor-pointer" onClick={() => router.push(`/quotations/${q.id}`)}>
                  <TableCell><Link href={`/quotations/${q.id}`} className="font-medium underline-offset-4 hover:underline">{q.id}</Link></TableCell>
                  <TableCell>{d(q.date)}</TableCell>
                  <TableCell>{q.customer}</TableCell>
                  <TableCell>₹{q.total}</TableCell>
                  <TableCell>{d(q.validUntil)}</TableCell>
                  <TableCell>
                    <Badge variant={status === "Open" ? "outline" : status === "Converted" ? "secondary" : "destructive"}>
                      {status}{q.invoiceId && ` · ${q.invoiceId}`}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
            {sorted.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No quotations yet.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
