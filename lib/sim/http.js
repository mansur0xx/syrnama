export class ApiError extends Error {
  constructor(status, code, ru, kk, details = null, extra = null) {
    super(ru || code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.ru = ru;
    this.kk = kk;
    this.details = details;
    this.extra = extra;
  }
}

export function ok(data, init = {}) {
  const headers = new Headers(init.headers || {});
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json; charset=utf-8");
  }
  return Response.json({ ok: true, ...data }, { status: 200, ...init, headers });
}

export function fail(status, code, ru, kk, details = null, extra = null) {
  const body = {
    ok: false,
    error: {
      code,
      message: { ru, kk },
      details: details || null,
    },
    ...(extra && typeof extra === "object" ? extra : {}),
  };
  return Response.json(body, {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export function clientIp(req) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
}

export function handler(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) {
        return fail(e.status, e.code, e.ru, e.kk, e.details, e.extra);
      }
      console.error("[syrnama api]", req.url, e);
      return fail(500, "INTERNAL", "Внутренняя ошибка сервера", "Сервердің ішкі қатесі");
    }
  };
}
