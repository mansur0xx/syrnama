// Live votes (in memory of the running server; good enough for the demo).
export const dynamic = "force-dynamic";
const V = globalThis.__syrVotes || (globalThis.__syrVotes = {});
export async function GET() { return Response.json({ votes: V }); }
export async function POST(req) {
  const { q, o } = await req.json();
  if (typeof q !== "string" || typeof o !== "string" || q.length > 20 || o.length > 20 || !/^[a-z0-9_]+$/.test(q + o)) return Response.json({ error: "bad" }, { status: 400 });
  V[q] = V[q] || {}; V[q][o] = (V[q][o] || 0) + 1;
  return Response.json({ votes: V });
}
