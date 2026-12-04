import {
  BUILD_TYPES,
  DEMO_SCENARIO,
  HOSPITALS,
  INCIDENTS,
  SIM,
  SITES,
  STATIONS,
  TRAFFIC,
} from "@/lib/sim/constants";
import { snap } from "@/lib/sim/graph";
import { handler, ok } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const metaPayload = {
  stations: STATIONS.map((s) => ({ ...s, nodeId: snap(s.ll).id })),
  hospitals: HOSPITALS.map((h) => ({ ...h, nodeId: snap(h.ll).id })),
  incidents: INCIDENTS.map((i) => ({ ...i, nodeId: snap(i.ll).id })),
  sites: SITES.map((s) => ({ ...s, nodeId: snap(s.ll).id })),
  buildTypes: BUILD_TYPES,
  traffic: TRAFFIC,
  demoScenario: DEMO_SCENARIO,
  sim: SIM,
};

export const GET = handler(async () => {
  return ok(metaPayload);
});
