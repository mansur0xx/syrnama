import { rateLimited } from "@/lib/claude";
import { vote } from "@/lib/sim/polls";
import { ApiError, clientIp, fail, handler, ok, readJson } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const POST = handler(async (req) => {
  if (rateLimited(`vote:${clientIp(req)}`, 20)) {
    return fail(429, "RATE_LIMITED", "Слишком много голосов, повторите через минуту", "Дауыс саны тым көп, бір минуттан кейін қайталаңыз");
  }
  const body = await readJson(req);
  if (!body || typeof body !== "object") {
    throw new ApiError(400, "BAD_REQUEST", "Некорректный JSON-запрос", "JSON сұрауы қате");
  }
  const result = await vote({
    pollId: body.pollId,
    optionId: body.optionId,
    clientId: body.clientId,
  });
  return ok(result);
});
