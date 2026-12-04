import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function main() {
  console.log("Exporting demo bundle from", BASE);
  const [ru, kk] = await Promise.all([
    fetchJson(`${BASE}/api/demo?lang=ru`),
    fetchJson(`${BASE}/api/demo?lang=kk`),
  ]);

  const outPath = path.join(process.cwd(), "public", "demo.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const json = JSON.stringify({ ru, kk });
  fs.writeFileSync(outPath, json);
  console.log(`Written ${outPath} (${(json.length / 1024).toFixed(1)} KB)`);
}

main().catch((err) => {
  console.error("Failed to export demo.json:", err);
  process.exit(1);
});
