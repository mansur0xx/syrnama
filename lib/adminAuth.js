// Officials do not self-register. One admin account comes from env: ADMIN_LOGIN / ADMIN_PASSWORD.
// The session cookie holds a SHA-256 of login:password:salt, never the password itself.
export const COOKIE = "syr_ops";
export function creds() {
  return { login: process.env.ADMIN_LOGIN || "akimat", password: process.env.ADMIN_PASSWORD || "kzo2026" };
}
export async function token() {
  const { login, password } = creds();
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${login}:${password}:syrnama-ops`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
export async function isAdmin(value) { return !!value && value === (await token()); }
