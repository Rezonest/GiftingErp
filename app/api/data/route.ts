import { connection } from "next/server";
import { apply, readAll, type Change } from "@/lib/db";

// Everything the app shows: products, bills, quotations and gifts.
export async function GET() {
  await connection(); // read the database on every request, never at build time
  return Response.json(readAll(), { headers: { "Cache-Control": "no-store" } });
}

// A batch of changes from the app, saved together or not at all.
export async function POST(req: Request) {
  const { changes } = (await req.json()) as { changes: Change[] };
  if (!Array.isArray(changes)) return Response.json({ error: "changes must be a list" }, { status: 400 });
  try {
    apply(changes);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
