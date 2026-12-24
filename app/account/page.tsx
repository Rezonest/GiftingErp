"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useStore } from "@/lib/store";

type Account = { id: string; username: string; name: string; role: "admin" | "staff"; created: string };

// Sends a request and shows its error, if any. Returns whether it worked.
async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return true;
  toast.error((res && (await res.json().catch(() => null))?.error) ?? "Can't reach the server");
  return false;
}

export default function AccountPage() {
  const { user } = useStore();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [reset, setReset] = useState<Account | null>(null);
  const isAdmin = user?.role === "admin";

  const [changed, setChanged] = useState(0); // bumped after adding or removing a login, to reload the list
  const loadAccounts = () => setChanged((n) => n + 1);
  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/users", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setAccounts);
  }, [isAdmin, changed]);

  async function changeOwn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    if (f.password !== f.confirm) return toast.error("The passwords don't match");
    if (await send("/api/users", "PATCH", { password: f.password })) {
      toast.success("Password changed");
      form.reset();
    }
  }

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    if (await send("/api/users", "POST", f)) {
      toast.success(`${f.name} can now log in as ${f.username}`);
      form.reset();
      loadAccounts();
    }
  }

  async function setPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    if (await send("/api/users", "PATCH", { id: reset!.id, password })) {
      toast.success(`New password set for ${reset!.name}`);
      setReset(null);
    }
  }

  async function remove(a: Account) {
    if (!confirm(`Remove ${a.name} (${a.username})? They won't be able to log in.`)) return;
    if (await send(`/api/users?id=${encodeURIComponent(a.id)}`, "DELETE")) {
      toast.success(`${a.name} removed`);
      loadAccounts();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Account</h1>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Change my password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={changeOwn} className="space-y-3">
            <Input name="password" type="password" placeholder="New password (at least 8 characters)" autoComplete="new-password" minLength={8} required />
            <Input name="confirm" type="password" placeholder="Repeat new password" autoComplete="new-password" required />
            <Button>Change password</Button>
          </form>
        </CardContent>
      </Card>

      {isAdmin && (
        <>
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle>Add a login</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
                <Input name="name" placeholder="Name" required />
                <Input name="username" placeholder="Username" autoCapitalize="none" required />
                <Input name="password" type="password" placeholder="Password (at least 8 characters)" autoComplete="new-password" minLength={8} required />
                <select name="role" defaultValue="staff" className="rounded-md border bg-white px-3 text-sm">
                  <option value="staff">Staff: bills, payments, quotations, gifts</option>
                  <option value="admin">Admin: everything</option>
                </select>
                <Button className="sm:col-span-2">Add login</Button>
              </form>
            </CardContent>
          </Card>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>{a.name}{a.id === user?.id && " (you)"}</TableCell>
                  <TableCell>{a.username}</TableCell>
                  <TableCell className="capitalize">{a.role}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    {a.id !== user?.id && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => setReset(a)}>Set password</Button>
                        <Button size="sm" variant="outline" className="text-destructive" onClick={() => remove(a)}>Remove</Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}

      <Dialog open={!!reset} onOpenChange={(o) => !o && setReset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New password for {reset?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={setPassword} className="space-y-3">
            <Input name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required />
            <p className="text-xs text-muted-foreground">They will be logged out everywhere and must use the new password.</p>
            <Button className="w-full">Set password</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
