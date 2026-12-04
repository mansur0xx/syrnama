import { rateLimited } from "@/lib/claude";
import { compareStreet } from "@/lib/sim/street";
import { ApiError, clientIp, fail, handler, ok, readJson } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const POST = handler(async (req) => {
  if (rateLimited(`sim:${clientIp(req)}`, 30)) {
    return fail(429, "RATE_LIMITED", "Слишком много запросов, повторите через минуту", "Сұраулар тым көп, бір минуттан кейін қайталаңыз");
  }
  const body = await readJson(req);
  if (body === null) {
    throw new ApiError(400, "BAD_REQUEST", "Некорректный JSON-запрос", "JSON сұрауы қате");
  }
  const result = compareStreet({ traffic: body.traffic });
  return ok(result);
});
