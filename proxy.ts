import { NextResponse, type NextRequest } from "next/server";

// Quick check before a page loads: no session cookie means straight to the login page.
// This only reads the cookie; every API route checks the session itself (lib/auth.ts).
export function proxy(req: NextRequest) {
  if (req.cookies.has("erp_session")) return NextResponse.next();
  const url = new URL("/login", req.url);
  url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  // Every page except the login page, the API and Next.js's own files.
  matcher: ["/((?!login|api|_next/|favicon.ico).*)"],
};
