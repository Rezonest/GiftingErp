import "server-only";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "./db";

export type User = { id: string; username: string; name: string; role: "admin" | "staff" };
export const COOKIE = "erp_session";
const DAYS = 30;
const run = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("hex")}:${(await run(pw, salt, 64)).toString("hex")}`;
}

async function checkPassword(pw: string, stored: string) {
  const [, salt, hash] = stored.split(":");
  const want = Buffer.from(hash, "hex");
  return timingSafeEqual(await run(pw, Buffer.from(salt, "hex"), want.length), want);
}

export function passwordProblem(pw: unknown) {
  return typeof pw !== "string" || pw.length < 8 ? "Password must be at least 8 characters" : null;
}

export const userCount = () => (db().prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;

export async function createUser(u: { username: string; name: string; role: "admin" | "staff"; password: string }) {
  const id = randomUUID();
  db().prepare("INSERT INTO users (id, username, name, role, password_hash, created) VALUES (?, ?, ?, ?, ?, ?)").run(
    id, u.username.trim(), u.name.trim(), u.role, await hashPassword(u.password), new Date().toISOString(),
  );
  return id;
}

// Five wrong passwords for a username lock it for 10 minutes.
const fails = new Map<string, { n: number; until: number }>();

export async function login(username: string, password: string): Promise<User | string> {
  const key = username.trim().toLowerCase();
  const now = Date.now();
  const f = fails.get(key);
  if (f && f.n >= 5 && f.until > now) return "Too many wrong passwords. Try again in 10 minutes.";
  const row = db().prepare("SELECT id, username, name, role, password_hash FROM users WHERE username = ?").get(username.trim()) as
    | (User & { password_hash: string })
    | undefined;
  // Check a password even for an unknown user, so the reply takes the same time either way.
  const ok = await checkPassword(password, row?.password_hash ?? "scrypt:00:" + "00".repeat(64));
  if (!row || !ok) {
    const cur = f && f.until > now ? f : { n: 0, until: now + 10 * 60_000 }; // count failures within 10 minutes
    cur.n++;
    if (cur.n >= 5) cur.until = now + 10 * 60_000;
    fails.set(key, cur);
    return "Wrong username or password";
  }
  fails.delete(key);
  return { id: row.id, username: row.username, name: row.name, role: row.role };
}

export async function startSession(userId: string, secure: boolean) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  const d = db();
  d.prepare("DELETE FROM sessions WHERE expires < ?").run(new Date().toISOString());
  d.prepare("INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)").run(sha(token), userId, expires.toISOString());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure, path: "/", expires });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha(token));
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const u = db()
    .prepare("SELECT u.id, u.username, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?")
    .get(sha(token), new Date().toISOString()) as User | undefined;
  return u ? { ...u } : null;
}

// For route handlers: the signed-in user, or a 401/403 response to send back.
export async function requireUser(role?: "admin"): Promise<User | Response> {
  const u = await currentUser();
  if (!u) return Response.json({ error: "Please log in" }, { status: 401 });
  if (role && u.role !== role) return Response.json({ error: "Only an admin can do that" }, { status: 403 });
  return u;
}

// Cookies get the Secure flag when the site is served over HTTPS (directly or behind Nginx).
export const isHttps = (req: Request) => new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
