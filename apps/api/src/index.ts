export interface Env {
  APP_ENV?: string;
  ALLOWED_ORIGINS?: string;
}

const SERVICE = "starlink-ai-api";

function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...headers,
    },
  });
}

function corsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (!origin || !allowed.includes(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "Content-Type, Authorization, Idempotency-Key",
    "access-control-max-age": "86400",
    "vary": "Origin",
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      if (request.method !== "GET") {
        return json({ ok: false, error: "Method not allowed" }, 405, cors);
      }
      return json({
        ok: true,
        service: SERVICE,
        stage: "foundation",
        environment: env.APP_ENV ?? "development",
      }, 200, cors);
    }

    if (url.pathname === "/v1") {
      return json({ ok: true, version: "v1", service: SERVICE }, 200, cors);
    }

    return json({ ok: false, error: "Not found" }, 404, cors);
  },
};
