import Anthropic from "@anthropic-ai/sdk";
import { extractJson } from "./claude.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
let client = null;

const SYSTEM_PROMPT = `Ты — аналитик системы поддержки решений Syrnama для акимата Кызылорды.
Решение УЖЕ принято кодом по результатам симуляции и голосам жителей. Твоя задача — только объяснить его.
Правила:
1. Не меняй рекомендацию. Рекомендуемый вариант — поле recommended.
2. Используй ТОЛЬКО числа из входного JSON. Не придумывай новых чисел, процентов, сумм и дат. Можно округлять.
3. Если agreesWithCitizens = false, прямо и уважительно объясни, почему большинство жителей выбрало другое и какие ограничения города это перевешивают.
4. Пиши на языке из поля lang: "ru" — русский, "kk" — казахский. Простым языком, без канцелярита, без markdown.
5. Отвечай ТОЛЬКО JSON-объектом без пояснений вокруг:
{"summary":"1–2 предложения","reasoning":["3–5 пунктов, в каждом есть цифра"],"risks":["2–3 риска"],"expected":"ожидаемый результат с цифрой","humanCheck":"что должен проверить специалист акимата перед внедрением"}`;

function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return (client ||= new Anthropic({ maxRetries: 1, timeout: 15000 }));
}

function collectAllowedNumbers(facts) {
  const allowed = new Set();
  for (let i = 0; i <= 10; i++) allowed.add(i);

  const raw = JSON.stringify(facts);
  const matches = raw.match(/\d+(?:[.,]\d+)?/g) || [];
  for (const m of matches) {
    const n = Number(m.replace(",", "."));
    if (!Number.isFinite(n)) continue;
    allowed.add(n);
    allowed.add(Math.round(n));
    allowed.add(Math.floor(n));
    allowed.add(Math.ceil(n));
    allowed.add(Math.round(n * 10) / 10);
    // Percentage form of 0..1 scores/shares
    if (n >= 0 && n <= 1) {
      allowed.add(Math.round(n * 100));
    }
    // mm:ss representation for seconds
    if (n >= 30 && n <= 3600) {
      const s = Math.round(n);
      allowed.add(Math.floor(s / 60));
      allowed.add(s % 60);
    }
  }
  return Array.from(allowed);
}

function isAllowedNumber(n, allowedList) {
  for (let i = 0; i < allowedList.length; i++) {
    const a = allowedList[i];
    if (Math.abs(n - a) <= 1.0001) return true;
  }
  return false;
}

export function parseAndValidate(text, facts) {
  let obj;
  try {
    const parsed = extractJson(text);
    obj = typeof parsed === "string" ? JSON.parse(parsed) : parsed;
  } catch {
    return null;
  }

  if (!obj || typeof obj !== "object") return null;
  if (typeof obj.summary !== "string" || !obj.summary.trim() || obj.summary.length > 400) return null;
  if (!Array.isArray(obj.reasoning) || obj.reasoning.length < 2 || obj.reasoning.length > 6) return null;
  if (!obj.reasoning.every((x) => typeof x === "string" && x.trim().length > 0)) return null;
  if (!Array.isArray(obj.risks) || obj.risks.length < 1 || obj.risks.length > 4) return null;
  if (!obj.risks.every((x) => typeof x === "string" && x.trim().length > 0)) return null;
  if (typeof obj.expected !== "string" || !obj.expected.trim()) return null;
  if (typeof obj.humanCheck !== "string" || !obj.humanCheck.trim()) return null;

  // Anti-hallucination number guard
  const allowedList = collectAllowedNumbers(facts);
  const allText = [obj.summary, ...obj.reasoning, ...obj.risks, obj.expected, obj.humanCheck].join(" ");
  const found = allText.match(/\d+(?:[.,]\d+)?/g) || [];
  for (const token of found) {
    const val = Number(token.replace(",", "."));
    if (!Number.isFinite(val)) continue;
    if (!isAllowedNumber(val, allowedList)) {
      console.warn("[llm] number guard rejected:", val);
      return null;
    }
  }

  return {
    summary: obj.summary.trim(),
    reasoning: obj.reasoning.map((s) => s.trim()),
    risks: obj.risks.map((s) => s.trim()),
    expected: obj.expected.trim(),
    humanCheck: obj.humanCheck.trim(),
  };
}

export async function explain(facts, lang = "ru") {
  const c = getClient();
  if (!c) return null;
  try {
    const msg = await c.messages.create({
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: "low" },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: JSON.stringify({ lang, ...facts }) }],
    });
    if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") return null;
    const text = (msg.content || [])
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");
    return parseAndValidate(text, facts);
  } catch (e) {
    console.error("[llm] Claude explain failed, using template:", e.message);
    return null;
  }
}
