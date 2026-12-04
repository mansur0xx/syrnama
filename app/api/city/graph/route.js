import { GRAPH } from "@/lib/sim/graph";
import { handler, ok } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const GET = handler(async () => {
  return ok(
    {
      version: GRAPH.version,
      bbox: GRAPH.bbox,
      nodes: GRAPH.nodes,
      edges: GRAPH.edges,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    }
  );
});
