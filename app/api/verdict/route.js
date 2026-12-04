import { rateLimited } from "@/lib/claude";
import { ApiError, clientIp, fail, handler, ok, readJson } from "@/lib/sim/http";
import { computeVerdict } from "@/lib/sim/verdict";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const POST = handler(async (req) => {
  const ip = clientIp(req);
  if (rateLimited(`sim:${ip}`, 30)) {
    return fail(429, "RATE_LIMITED", "Слишком много запросов, повторите через минуту", "Сұраулар тым көп, бір минуттан кейін қайталаңыз");
  }
  const body = await readJson(req);
  if (!body || typeof body !== "object") {
    throw new ApiError(400, "BAD_REQUEST", "Некорректный JSON-запрос", "JSON сұрауы қате");
  }

  let explainWithAI = body.explain !== false;
  if (explainWithAI && process.env.ANTHROPIC_API_KEY) {
    if (rateLimited(`llm:${ip}`, 8)) {
      explainWithAI = false;
    }
  }

  const result = await computeVerdict({
    topic: body.topic,
    params: body.params || {},
    weights: body.weights || {},
    lang: body.lang === "kk" ? "kk" : "ru",
    explainWithAI,
  });

  return ok(result);
});
