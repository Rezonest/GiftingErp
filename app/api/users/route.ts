import { createUser, hashPassword, passwordProblem, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

const ROLES = ["admin", "staff"];

// Admin: list accounts.
export async function GET() {
  const me = await requireUser("admin");
  if (me instanceof Response) return me;
  return Response.json(db().prepare("SELECT id, username, name, role, created FROM users ORDER BY created").all());
}

// Admin: add an account.
export async function POST(req: Request) {
  const me = await requireUser("admin");
  if (me instanceof Response) return me;
  const { username, name, role, password } = (await req.json()) as Record<string, string | undefined>;
  if (!username?.trim() || !name?.trim() || !ROLES.includes(role ?? "")) return Response.json({ error: "Enter name, username and role" }, { status: 400 });
  const bad = passwordProblem(password);
  if (bad) return Response.json({ error: bad }, { status: 400 });
  if (db().prepare("SELECT 1 FROM users WHERE username = ?").get(username.trim())) return Response.json({ error: "That username is taken" }, { status: 409 });
  await createUser({ username, name, role: role as "admin" | "staff", password: password! });
  return Response.json({ ok: true });
}

// Change a password: your own, or anyone's if you are an admin. Their other logins are signed out.
export async function PATCH(req: Request) {
  const me = await requireUser();
  if (me instanceof Response) return me;
  const { id, password } = (await req.json()) as { id?: string; password?: string };
  const target = id ?? me.id;
  if (target !== me.id && me.role !== "admin") return Response.json({ error: "Only an admin can do that" }, { status: 403 });
  const bad = passwordProblem(password);
  if (bad) return Response.json({ error: bad }, { status: 400 });
  const d = db();
  const res = d.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(await hashPassword(password!), target);
  if (!res.changes) return Response.json({ error: "No such user" }, { status: 404 });
  if (target !== me.id) d.prepare("DELETE FROM sessions WHERE user_id = ?").run(target);
  return Response.json({ ok: true });
}

// Admin: remove an account (not your own).
export async function DELETE(req: Request) {
  const me = await requireUser("admin");
  if (me instanceof Response) return me;
  const id = new URL(req.url).searchParams.get("id");
  if (!id || id === me.id) return Response.json({ error: "You can't remove your own account" }, { status: 400 });
  db().prepare("DELETE FROM users WHERE id = ?").run(id);
  return Response.json({ ok: true });
}
