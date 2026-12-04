#!/usr/bin/env bash
set -euo pipefail

B=${B:-http://localhost:3000}

echo "=== 1. /api/health ==="
curl -s "$B/api/health" | jq '{ok, ai, model, graph}'

echo "=== 2. /api/city/graph ==="
curl -s "$B/api/city/graph" | jq '{ok, version, nodes: (.nodes|length), edges: (.edges|length)}'

echo "=== 3. /api/city/meta ==="
curl -s "$B/api/city/meta" | jq '{ok, station0: .stations[0], demoScenario}'

echo "=== 4. /api/ambulance/compare ==="
curl -s -XPOST "$B/api/ambulance/compare" -H 'content-type: application/json' \
  -d '{"from":"st1","to":"i1","traffic":"peak"}' | jq '{ok, normalSec: .normal.timeSec, aiSec: .ai.timeSec, diff}'

echo "=== 5. /api/ambulance/simulate (coords) ==="
curl -s -XPOST "$B/api/ambulance/simulate" -H 'content-type: application/json' \
  -d '{"from":"st1","to":[44.875,65.51],"mode":"ai"}' | jq '{ok, timeSec, greenIntersections, trackLen: (.track|length)}'

echo "=== 6. Error checks ==="
curl -s -XPOST "$B/api/ambulance/compare" -H 'content-type: application/json' -d '{"from":"st9","to":"i1"}' | jq '.error.code'
curl -s -XPOST "$B/api/ambulance/compare" -H 'content-type: application/json' -d 'кривой json' | jq '.error.code'

echo "=== 7. /api/build/compare ==="
curl -s -XPOST "$B/api/build/compare" -H 'content-type: application/json' -d '{"type":"apartment","units":400}' | jq '{ok, ranking, best, sites: [.results[]|{site,school:.school.afterPct,v:.violations}]}'

echo "=== 8. /api/polls & /api/polls/vote ==="
CID="smoke-client-$(date +%s)"
curl -s "$B/api/polls?clientId=$CID" | jq '.polls[]|{id,total,myVote}'
curl -s -XPOST "$B/api/polls/vote" -H 'content-type: application/json' -d "{\"pollId\":\"p_build\",\"optionId\":\"s2\",\"clientId\":\"$CID\"}" | jq '.ok'
curl -s -XPOST "$B/api/polls/vote" -H 'content-type: application/json' -d "{\"pollId\":\"p_build\",\"optionId\":\"s2\",\"clientId\":\"$CID\"}" | jq '{ok, code: .error.code, hasPoll: (.poll != null)}'

echo "=== 9. /api/street/compare ==="
curl -s -XPOST "$B/api/street/compare" -H 'content-type: application/json' -d '{}' | jq '{ok, best, targetEdges: (.targetEdges|length), options: [.options[]|{id,networkDelayPct,score}]}'

echo "=== 10. /api/signals/optimize ==="
curl -s -XPOST "$B/api/signals/optimize" -H 'content-type: application/json' -d '{}' | jq '{ok, best, plans: [.plans[]|{id,cycleSec,avgDelaySec,maxSaturation}]}'

echo "=== 11. /api/verdict (ru & kk) ==="
for t in build street ambulance signals; do
  curl -s -XPOST "$B/api/verdict" -H 'content-type: application/json' -d "{\"topic\":\"$t\",\"lang\":\"ru\"}" \
    | jq "{t:\"$t\", rec:.recommended.id, agree:.agreesWithCitizens, src:.explanation.source, sum:.explanation.summary}"
done
curl -s -XPOST "$B/api/verdict" -H 'content-type: application/json' -d '{"topic":"build","lang":"kk"}' | jq '{ok, rec:.recommended.id, sum:.explanation.summary}'

echo "=== 12. /api/demo ==="
curl -s "$B/api/demo?lang=ru" | jq 'keys'

echo "=== 13. Determinism ==="
a=$(curl -s -XPOST "$B/api/ambulance/compare" -H 'content-type: application/json' -d '{"from":"st1","to":"i1"}' | md5sum)
b=$(curl -s -XPOST "$B/api/ambulance/compare" -H 'content-type: application/json' -d '{"from":"st1","to":"i1"}' | md5sum)
if [ "$a" = "$b" ]; then
  echo "DETERMINISTIC_OK"
else
  echo "DETERMINISTIC_FAIL"
  exit 1
fi
