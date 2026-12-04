import { POLLS } from "./constants.js";
import { ApiError } from "./http.js";

const CLIENT_ID_RE = /^[A-Za-z0-9-_]{8,64}$/;

function getMemStore() {
  if (!globalThis.__syrPolls) {
    globalThis.__syrPolls = {
      counts: {},
      voters: {},
    };
  }
  return globalThis.__syrPolls;
}

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

async function redisCmd(cfg, args) {
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

async function readPollLive(pollId, clientId) {
  const cfg = getRedisConfig();
  if (cfg) {
    try {
      const rawCounts = await redisCmd(cfg, ["HGETALL", `syr:poll:${pollId}`]);
      const counts = {};
      if (Array.isArray(rawCounts)) {
        for (let i = 0; i < rawCounts.length; i += 2) {
          counts[rawCounts[i]] = parseInt(rawCounts[i + 1], 10) || 0;
        }
      } else if (rawCounts && typeof rawCounts === "object") {
        for (const [k, v] of Object.entries(rawCounts)) {
          counts[k] = parseInt(v, 10) || 0;
        }
      }
      let myVote = null;
      if (clientId) {
        myVote = (await redisCmd(cfg, ["HGET", `syr:votes:${pollId}`, clientId])) || null;
      }
      return { counts, myVote };
    } catch (e) {
      console.error("[polls] Redis read failed, falling back to memory:", e.message);
    }
  }

  const mem = getMemStore();
  const counts = mem.counts[pollId] || {};
  const voters = mem.voters[pollId];
  const myVote = clientId && voters ? voters.get(clientId) || null : null;
  return { counts, myVote };
}

async function recordVote(pollId, optionId, clientId) {
  const cfg = getRedisConfig();
  if (cfg) {
    try {
      const added = await redisCmd(cfg, ["SADD", `syr:voters:${pollId}`, clientId]);
      if (Number(added) === 0) {
        return { alreadyVoted: true };
      }
      await redisCmd(cfg, ["HINCRBY", `syr:poll:${pollId}`, optionId, "1"]);
      await redisCmd(cfg, ["HSET", `syr:votes:${pollId}`, clientId, optionId]);
      return { alreadyVoted: false };
    } catch (e) {
      console.error("[polls] Redis write failed, falling back to memory:", e.message);
    }
  }

  const mem = getMemStore();
  if (!mem.counts[pollId]) mem.counts[pollId] = {};
  if (!mem.voters[pollId]) mem.voters[pollId] = new Map();
  if (mem.voters[pollId].has(clientId)) {
    return { alreadyVoted: true };
  }
  mem.voters[pollId].set(clientId, optionId);
  mem.counts[pollId][optionId] = (mem.counts[pollId][optionId] || 0) + 1;
  return { alreadyVoted: false };
}

function formatPoll(def, liveCounts, myVote) {
  let seeded = 0;
  let live = 0;
  const rawOpts = def.options.map((o) => {
    const l = liveCounts[o.id] || 0;
    seeded += o.seed;
    live += l;
    return {
      id: o.id,
      label: o.label,
      votes: o.seed + l,
      pct: 0,
    };
  });
  const total = seeded + live;

  if (total > 0) {
    let sumPct = 0;
    for (let i = 0; i < rawOpts.length; i++) {
      rawOpts[i].pct = Math.round((rawOpts[i].votes / total) * 100);
      sumPct += rawOpts[i].pct;
    }
    const diff = 100 - sumPct;
    if (diff !== 0) {
      // Adjust the option with the largest votes (or last option) so sum === 100
      let idx = rawOpts.length - 1;
      for (let i = rawOpts.length - 1; i >= 0; i--) {
        if (rawOpts[i].votes > 0) {
          idx = i;
          break;
        }
      }
      rawOpts[idx].pct = Math.max(0, rawOpts[idx].pct + diff);
    }
  }

  return {
    id: def.id,
    topic: def.topic,
    question: def.question,
    options: rawOpts,
    total,
    seeded,
    live,
    myVote: myVote || null,
  };
}

export async function getPolls(clientId = null) {
  const validClient = clientId && CLIENT_ID_RE.test(clientId) ? clientId : null;
  const polls = [];
  for (const def of POLLS) {
    const { counts, myVote } = await readPollLive(def.id, validClient);
    polls.push(formatPoll(def, counts, myVote));
  }
  return polls;
}

export async function getPollByTopic(topic) {
  const def = POLLS.find((p) => p.topic === topic);
  if (!def) return null;
  const { counts } = await readPollLive(def.id, null);
  return formatPoll(def, counts, null);
}

export async function vote({ pollId, optionId, clientId }) {
  if (!clientId || typeof clientId !== "string" || !CLIENT_ID_RE.test(clientId)) {
    throw new ApiError(
      400,
      "BAD_REQUEST",
      "Некорректный clientId (ожидается строка 8–64 символа)",
      "clientId қате (8–64 таңбадан тұратын жол болуы тиіс)",
      { field: "clientId" }
    );
  }
  const def = POLLS.find((p) => p.id === pollId);
  if (!def) {
    throw new ApiError(404, "NOT_FOUND", `Опрос не найден: ${pollId}`, `Сауалнама табылмады: ${pollId}`, { field: "pollId" });
  }
  const opt = def.options.find((o) => o.id === optionId);
  if (!opt) {
    throw new ApiError(404, "NOT_FOUND", `Вариант не найден: ${optionId}`, `Нұсқа табылмады: ${optionId}`, { field: "optionId" });
  }

  const { alreadyVoted } = await recordVote(pollId, optionId, clientId);
  const { counts, myVote } = await readPollLive(pollId, clientId);
  const poll = formatPoll(def, counts, myVote);

  if (alreadyVoted) {
    throw new ApiError(
      409,
      "ALREADY_VOTED",
      "Вы уже проголосовали в этом опросе",
      "Сіз бұл сауалнамада дауыс бердіңіз",
      { pollId },
      { poll }
    );
  }

  return { poll };
}
