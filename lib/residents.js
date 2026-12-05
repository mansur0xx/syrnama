// Demo resident accounts, kept in this browser only. Officials never register here: their account is on the server.
const KEY = "syr-residents";
export const RESERVED = ["akimat", "admin", "аким", "акимат", "ops", "root"];
export async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("syr:" + s));
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
}
export const all = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
export async function register({ name, phone, login, password }) {
  const l = login.trim().toLowerCase();
  if (RESERVED.includes(l)) return "Этот логин занят";
  const list = all();
  if (list.some((r) => r.login === l)) return "Такой логин уже есть";
  list.push({ name: name.trim(), phone: phone.trim(), login: l, pass: await hash(password), role: "resident" });
  localStorage.setItem(KEY, JSON.stringify(list));
  localStorage.setItem("syr-user", JSON.stringify({ name: name.trim(), login: l, role: "resident" }));
  return null;
}
export async function signIn(login, password) {
  const l = login.trim().toLowerCase(), h = await hash(password);
  const r = all().find((x) => x.login === l && x.pass === h);
  if (!r) return false;
  localStorage.setItem("syr-user", JSON.stringify({ name: r.name, login: r.login, role: "resident" }));
  return true;
}
