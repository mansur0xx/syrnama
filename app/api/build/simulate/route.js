import { rateLimited } from "@/lib/claude";
import { simulateBuild } from "@/lib/sim/build";
import { ApiError, clientIp, fail, handler, ok, readJson } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const POST = handler(async (req) => {
  if (rateLimited(`sim:${clientIp(req)}`, 30)) {
    return fail(429, "RATE_LIMITED", "Слишком много запросов, повторите через минуту", "Сұраулар тым көп, бір минуттан кейін қайталаңыз");
  }
  const body = await readJson(req);
  if (!body || typeof body !== "object") {
    throw new ApiError(400, "BAD_REQUEST", "Некорректный JSON-запрос", "JSON сұрауы қате");
  }
  if (!body.site || typeof body.site !== "string") {
    throw new ApiError(400, "BAD_REQUEST", "Не указан участок (site)", "Учаске (site) көрсетілмеген", { field: "site" });
  }
  if (!body.type || typeof body.type !== "string") {
    throw new ApiError(400, "BAD_REQUEST", "Не указан тип застройки (type)", "Құрылыс түрі (type) көрсетілмеген", { field: "type" });
  }
  const result = simulateBuild({
    site: body.site,
    type: body.type,
    units: body.units,
    traffic: body.traffic,
  });
  return ok(result);
});
