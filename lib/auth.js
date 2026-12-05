"use client";
import { useEffect, useState } from "react";
// Signed-in user lives in localStorage ("syr-user"). Null until read on the client.
export function useUser() {
  const [u, setU] = useState(undefined);
  useEffect(() => { try { setU(JSON.parse(localStorage.getItem("syr-user") || "null")); } catch { setU(null); } }, []);
  return u;
}
export function signOut() {
  localStorage.removeItem("syr-user");
  location.href = "/api/auth/logout";
}
