// Residents' written opinions (in memory of the running server; demo storage).
export const dynamic = "force-dynamic";
const L = globalThis.__syrOpinions || (globalThis.__syrOpinions = []);
const hits = globalThis.__syrOpHits || (globalThis.__syrOpHits = new Map());
const TOPICS = ["school", "clinic", "roads", "flood", "other"];
export async function GET() { return Response.json({ items: L.slice(0, 100) }); }
export async function POST(req) {
  const ip = req.headers.get("x-forwarded-for") || "local", now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= 5) return Response.json({ error: "Слишком часто. Подождите минуту." }, { status: 429 });
  const b = await req.json().catch(() => ({}));
  const text = String(b.text || "").replace(/\s+/g, " ").trim().slice(0, 600), name = String(b.name || "Житель").slice(0, 40), topic = TOPICS.includes(b.topic) ? b.topic : "other";
  if (text.length < 10) return Response.json({ error: "Напишите хотя бы 10 символов." }, { status: 400 });
  hits.set(ip, [...recent, now]);
  L.unshift({ id: now + "" + Math.floor(Math.random() * 1000), name, topic, text, t: now, likes: 0 });
  if (L.length > 300) L.length = 300;
  return Response.json({ items: L.slice(0, 100) });
}
// +1 to an opinion
export async function PATCH(req) {
  const { id } = await req.json().catch(() => ({}));
  const it = L.find((x) => x.id === id); if (it) it.likes++;
  return Response.json({ items: L.slice(0, 100) });
}
