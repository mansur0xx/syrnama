import { NextResponse } from "next/server";
import { COOKIE, isAdmin } from "@/lib/adminAuth";
// Admin centre /ops: only after signing in at /login with the admin login and password.
export async function middleware(req) {
  if (await isAdmin(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login?next=ops", req.url));
}
export const config = { matcher: ["/ops", "/ops/:path*"] };
