import { GRAPH } from "@/lib/sim/graph";
import { handler, ok } from "@/lib/sim/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export const GET = handler(async () => {
  return ok({
    ai: Boolean(process.env.ANTHROPIC_API_KEY),
    model: process.env.CLAUDE_MODEL || "claude-haiku-5-5",
    graph: {
      version: GRAPH.version,
      nodes: GRAPH.nodes.length,
      edges: GRAPH.edges.length,
    },
    time: new Date().toISOString(),
  });
});
