import { getPolls } from "@/lib/sim/polls";
import { handler, ok } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const GET = handler(async (req) => {
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId");
  const polls = await getPolls(clientId);
  return ok({ polls });
});
