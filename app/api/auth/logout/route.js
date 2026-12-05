import { COOKIE } from "@/lib/adminAuth";
export async function GET(req) {
  return new Response(null, { status: 303, headers: { Location: new URL("/login", req.url).toString(), "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` } });
}
