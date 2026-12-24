import { requireUser } from "@/lib/auth";
import { apply, readAll, type Change } from "@/lib/db";

// Everything the app shows (products, bills, quotations, gifts) and who is logged in.
// Reading the session cookie makes this run on every request, never at build time.
export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  return Response.json({ ...readAll(), user }, { headers: { "Cache-Control": "no-store" } });
}

// A batch of changes from the app, saved together or not at all. Staff limits are checked in apply().
export async function POST(req: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { changes } = (await req.json()) as { changes: Change[] };
  if (!Array.isArray(changes)) return Response.json({ error: "changes must be a list" }, { status: 400 });
  try {
    apply(changes, user.role);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
