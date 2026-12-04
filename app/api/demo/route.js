import { DEMO_SCENARIO } from "@/lib/sim/constants";
import { compareAmbulance } from "@/lib/sim/ambulance";
import { compareBuild } from "@/lib/sim/build";
import { handler, ok } from "@/lib/sim/http";
import { getPolls } from "@/lib/sim/polls";
import { compareStreet } from "@/lib/sim/street";
import { computeVerdict } from "@/lib/sim/verdict";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const demoCache = (globalThis.__syrDemoCache ||= new Map());

export const GET = handler(async (req) => {
  const { searchParams } = new URL(req.url);
  const lang = searchParams.get("lang") === "kk" ? "kk" : "ru";

  if (demoCache.has(lang)) {
    return ok(demoCache.get(lang));
  }

  const ambulance = compareAmbulance(DEMO_SCENARIO);
  const build = compareBuild({ type: "apartment", units: 400 });
  const street = compareStreet({});
  const polls = await getPolls(null);

  const [vAmb, vBuild, vStreet] = await Promise.all([
    computeVerdict({ topic: "ambulance", lang, explainWithAI: true }),
    computeVerdict({ topic: "build", params: { type: "apartment", units: 400 }, lang, explainWithAI: true }),
    computeVerdict({ topic: "street", lang, explainWithAI: true }),
  ]);

  const payload = {
    scenario: DEMO_SCENARIO,
    ambulance,
    build,
    street,
    polls,
    verdicts: {
      ambulance: vAmb,
      build: vBuild,
      street: vStreet,
    },
    generatedAt: new Date().toISOString(),
  };

  demoCache.set(lang, payload);
  return ok(payload);
});
