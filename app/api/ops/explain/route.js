import { callClaude, hasKey, rateLimited } from "@/lib/claude";
import { cookies } from "next/headers";
import { COOKIE, isAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
const cache = globalThis.__opsCache || (globalThis.__opsCache = new Map());

const SYS = {
  explain: "Ты аналитик акимата Кызылорды. Объясни расчёт простым языком. Используй ТОЛЬКО числа из входных данных, ничего не выдумывай. Формат: три коротких абзаца с заголовками «Почему столько:», «Риски:», «Что проверить перед решением:». Всего до 120 слов.",
  tender: "Ты специалист по госзакупкам РК. Составь черновик технического задания для закупки. Используй ТОЛЬКО числа и законы из входных данных, ничего не выдумывай. Разделы: 1) Предмет закупки, 2) Объём и параметры, 3) Выделенная сумма и сроки, 4) Требования к поставщику (общие формулировки), 5) Контроль качества и гарантия (жалобы жителей на объект привязываются к договору подрядчика), 6) Правовая основа (дословно список законов). До 260 слов, без markdown-таблиц.",
};

export async function POST(req) {
  if (!(await isAdmin((await cookies()).get(COOKIE)?.value))) return Response.json({ error: "forbidden" }, { status: 403 });
  const body = await req.json();
  const kind = body.kind === "tender" ? "tender" : "explain";
  const lang = body.lang === "kk" ? "kk" : "ru";
  const content = JSON.stringify({ объект: body.typeName, место: body.place, режим: body.mode === "ppp" ? "ГЧП / частный инвестор" : "госзакупка (открытый конкурс)", входные: body.inputs, итог: body.head, показатели: body.out, стоимость: body.costText, срок_месяцев: body.months, предупреждения: body.warn, законы: body.laws });
  const ck = kind + lang + content;
  if (cache.has(ck)) return Response.json({ text: cache.get(ck), source: "cache" });
  if (hasKey() && !rateLimited("ops", 20)) {
    try {
      const text = await callClaude({ system: SYS[kind] + (lang === "kk" ? " Жауапты қазақ тілінде жаз." : " Пиши по-русски."), content, maxTokens: kind === "tender" ? 900 : 450 });
      cache.set(ck, text); return Response.json({ text, source: "claude" });
    } catch (e) { /* fall back to template */ }
  }
  return Response.json({ text: template(kind, body), source: "template" });
}

function template(kind, b) {
  const out = (b.out || []).map((o) => o.k + ": " + o.v).join("; ");
  if (kind === "explain") return `Почему столько: ${b.why || ""} ${b.head}. ${out}.\n\nРиски: ${(b.warn || []).join(" ") || "существенных рисков по расчёту нет."}\n\nЧто проверить перед решением: исходные данные (число жителей, мест и мощностей рядом), участок и сети, наличие подрядчиков. Стоимость ${b.costText}, срок ${b.months} мес.`;
  return `1) Предмет закупки: строительство объекта «${b.typeName}» (${b.place}).\n\n2) Объём и параметры: ${b.head}. ${out}.\n\n3) Выделенная сумма и сроки: ${b.costText}, срок строительства ${b.months} мес.\n\n4) Требования к поставщику: лицензия на строительно-монтажные работы соответствующей категории, опыт строительства аналогичных объектов, отсутствие в реестре недобросовестных участников госзакупок.\n\n5) Контроль качества и гарантия: гарантийные обязательства подрядчика по договору; жалобы жителей на объект автоматически привязываются к договору через сервис Кепіл.\n\n6) Правовая основа:\n${(b.laws || []).map((l) => "• " + l).join("\n")}`;
}
