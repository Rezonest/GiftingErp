"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

// Only go back to a page of this app, never to another site. A full reload, so the data loads for this login.
function go(next: string | null) {
  location.href = next?.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export default function Login() {
  const next = useSearchParams().get("next");
  const [setup, setSetup] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { user: unknown; needsSetup: boolean }) => (d.user ? go(next) : setSetup(d.needsSetup)))
      .catch(() => setError("Can't reach the server"));
  }, [next]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (setup && f.password !== f.confirm) return setError("The passwords don't match");
    setBusy(true);
    setError("");
    const res = await fetch(setup ? "/api/auth/setup" : "/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(f),
    }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : { error: "Can't reach the server" };
    setBusy(false);
    if (res?.ok) go(next);
    else setError(out.error ?? "Something went wrong");
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{setup ? "Create the admin account" : "Gifting ERP · Log in"}</CardTitle>
        {setup && <p className="text-sm text-muted-foreground">No accounts exist yet. This first one is the admin; staff accounts are added later under Account.</p>}
      </CardHeader>
      <CardContent>
        {setup === null && !error ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            {setup && <Input name="name" placeholder="Your name" required />}
            <Input name="username" placeholder="Username" autoComplete="username" autoCapitalize="none" required />
            <Input name="password" type="password" placeholder={setup ? "Password (at least 8 characters)" : "Password"} autoComplete={setup ? "new-password" : "current-password"} required minLength={setup ? 8 : undefined} />
            {setup && <Input name="confirm" type="password" placeholder="Repeat password" autoComplete="new-password" required />}
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button className="w-full" disabled={busy}>{busy ? "Please wait…" : setup ? "Create account" : "Log in"}</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
