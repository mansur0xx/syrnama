import { rateLimited } from "@/lib/claude";
import { simulateAmbulance, validateAmbulanceInput } from "@/lib/sim/ambulance";
import { clientIp, fail, handler, ok, readJson } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const POST = handler(async (req) => {
  if (rateLimited(`sim:${clientIp(req)}`, 30)) {
    return fail(429, "RATE_LIMITED", "Слишком много запросов, повторите через минуту", "Сұраулар тым көп, бір минуттан кейін қайталаңыз");
  }
  const body = await readJson(req);
  const input = validateAmbulanceInput(body, true);
  const result = simulateAmbulance(input);
  return ok(result);
});
