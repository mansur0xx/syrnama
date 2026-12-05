"use client";
import { useEffect, useState } from "react";
import { useUser } from "@/lib/auth";
// One vote per question per account (account = login saved in this browser).
export function useVotes() {
  const user = useUser();
  const [votes, setVotes] = useState({}), [mine, setMine] = useState({});
  const key = user ? "syr-voted:" + user.login : null;
  useEffect(() => { setMine(key ? JSON.parse(localStorage.getItem(key) || "{}") : {}); }, [key]);
  useEffect(() => {
    const load = () => fetch("/api/voice").then((r) => r.json()).then((j) => setVotes(j.votes || {})).catch(() => {});
    load(); const t = setInterval(load, 4000); return () => clearInterval(t);
  }, []);
  const vote = async (q, o) => {
    if (!key || mine[q]) return;
    const m = { ...mine, [q]: o }; setMine(m); localStorage.setItem(key, JSON.stringify(m));
    try { const j = await (await fetch("/api/voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, o }) })).json(); setVotes(j.votes || {}); } catch {}
  };
  return { votes, mine, vote, user };
}
