import { createUser, isHttps, passwordProblem, startSession, userCount } from "@/lib/auth";

// Creates the first admin account. Works only while there are no accounts at all.
export async function POST(req: Request) {
  if (userCount() > 0) return Response.json({ error: "Setup is already done" }, { status: 409 });
  const { username, name, password } = (await req.json()) as { username?: string; name?: string; password?: string };
  if (!username?.trim() || !name?.trim()) return Response.json({ error: "Enter a name and username" }, { status: 400 });
  const bad = passwordProblem(password);
  if (bad) return Response.json({ error: bad }, { status: 400 });
  const id = await createUser({ username, name, role: "admin", password: password! });
  await startSession(id, isHttps(req));
  return Response.json({ ok: true });
}
