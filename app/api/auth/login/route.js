import { COOKIE, creds, token } from "@/lib/adminAuth";
// Checks the admin account. Residents are checked in the browser (demo), so a non-admin answer is just {admin:false}.
export async function POST(req) {
  const { login = "", password = "" } = await req.json().catch(() => ({}));
  const c = creds();
  if (login.trim().toLowerCase() !== c.login.toLowerCase() || password !== c.password) return Response.json({ admin: false });
  const res = Response.json({ admin: true });
  const secure = new URL(req.url).protocol === "https:";
  res.headers.append("Set-Cookie", `${COOKIE}=${await token()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure ? "; Secure" : ""}`);
  return res;
}
