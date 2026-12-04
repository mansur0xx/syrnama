// Rate limiter and JSON extractor helpers

const buckets = (globalThis.__syrRateBuckets ||= new Map());

/**
 * Simple sliding-window per-minute rate limiter.
 * Returns true if the request should be blocked (limit exceeded).
 */
export function rateLimited(key, perMin = 30) {
  const now = Date.now();
  const windowMs = 60_000;
  let list = buckets.get(key);
  if (!list) {
    list = [];
    buckets.set(key, list);
  }
  while (list.length > 0 && now - list[0] >= windowMs) {
    list.shift();
  }
  if (list.length >= perMin) {
    return true;
  }
  list.push(now);
  // Prevent unbounded memory growth
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.length === 0 || now - v[v.length - 1] >= windowMs) {
        buckets.delete(k);
      }
    }
  }
  return false;
}

/**
 * Extracts the first top-level JSON object string from text.
 */
export function extractJson(text) {
  if (!text || typeof text !== "string") return null;
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else {
      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          return text.slice(start, i + 1);
        }
      }
    }
  }
  return null;
}
