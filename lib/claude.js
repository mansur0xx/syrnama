// Minimal Claude API client (server-side only; the key never reaches the browser).
const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-4-5";

export function hasKey() {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function callClaude({ system, content, maxTokens = 350 }) {
  const r = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com") + "/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content }],
    }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error("Claude API " + r.status + ": " + (await r.text()).slice(0, 200));
  const data = await r.json();
  return data.content?.map((b) => b.text || "").join("") || "";
}

export function extractJson(s) {
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("no json");
  return JSON.parse(m[0]);
}

// Simple per-IP limiter to protect the $5 budget
const hits = globalThis.__qpHits || (globalThis.__qpHits = new Map());
export function rateLimited(ip, perMin = 8) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > perMin;
}
