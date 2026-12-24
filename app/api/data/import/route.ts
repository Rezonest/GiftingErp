import { requireUser } from "@/lib/auth";
import { importOnce, type Data } from "@/lib/db";

// One-time move of the data this browser saved before the database existed.
export async function POST(req: Request) {
  const me = await requireUser("admin");
  if (me instanceof Response) return me;
  const data = (await req.json()) as Data;
  try {
    const res = importOnce(data);
    return Response.json(res, { status: res.ok ? 200 : 409 });
  } catch (e) {
    return Response.json({ ok: false, reason: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
