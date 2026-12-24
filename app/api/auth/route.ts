import { currentUser, endSession, isHttps, login, startSession, userCount } from "@/lib/auth";

// Who is logged in, and whether the first admin account still has to be made.
export async function GET() {
  return Response.json({ user: await currentUser(), needsSetup: userCount() === 0 }, { headers: { "Cache-Control": "no-store" } });
}

// Log in.
export async function POST(req: Request) {
  const { username, password } = (await req.json()) as { username?: string; password?: string };
  if (!username || !password) return Response.json({ error: "Enter username and password" }, { status: 400 });
  const u = await login(username, password);
  if (typeof u === "string") return Response.json({ error: u }, { status: 401 });
  await startSession(u.id, isHttps(req));
  return Response.json({ user: u });
}

// Log out.
export async function DELETE() {
  await endSession();
  return Response.json({ ok: true });
}
