export interface Env {
  DB: D1Database;
  APP_ENV?: string;
  ALLOWED_ORIGINS?: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
}

interface AccessClaims {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  email?: string;
  name?: string;
  common_name?: string;
  exp?: number;
  nbf?: number;
}

class AuthenticationError extends Error {}

const SERVICE = "starlink-ai-api";

function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      ...headers,
    },
  });
}

function corsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get("Origin");
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((v) => v.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return { vary: "Origin" };
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "Content-Type, Authorization",
    "access-control-max-age": "86400",
    "vary": "Origin",
  };
}

function decodePart(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function decodeJsonPart<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(decodePart(value))) as T;
}

async function verifyAccessToken(request: Request, env: Env): Promise<AccessClaims> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) throw new AuthenticationError("Authentication required");
  const parts = token.split(".");
  if (parts.length !== 3) throw new AuthenticationError("Invalid access token");

  const header = decodeJsonPart<{ alg?: string; kid?: string }>(parts[0]);
  const claims = decodeJsonPart<AccessClaims>(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new AuthenticationError("Unsupported access token");

  const domain = env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const issuer = "https://" + domain;
  if (claims.iss !== issuer) throw new AuthenticationError("Invalid token issuer");
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audience.includes(env.ACCESS_AUD)) throw new AuthenticationError("Invalid token audience");

  const now = Math.floor(Date.now() / 1000);
  if (!claims.exp || claims.exp <= now || (claims.nbf && claims.nbf > now)) {
    throw new AuthenticationError("Expired or not-yet-valid access token");
  }
  if (!claims.sub || !claims.email || !claims.email.includes("@")) {
    throw new AuthenticationError("Access identity is incomplete");
  }

  const jwksUrl = issuer + "/cdn-cgi/access/certs";
  const jwksResponse = await fetch(jwksUrl, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!jwksResponse.ok) throw new AuthenticationError("Unable to verify access identity");
  const jwks = await jwksResponse.json() as { keys?: JsonWebKey[] };
  const jwk = (jwks.keys ?? []).find((key) => (key as JsonWebKey & { kid?: string }).kid === header.kid);
  if (!jwk) throw new AuthenticationError("Unknown access signing key");

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const signed = new TextEncoder().encode(parts[0] + "." + parts[1]);
  const signature = decodePart(parts[2]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signed);
  if (!valid) throw new AuthenticationError("Invalid access token signature");
  return claims;
}

async function resolveUser(request: Request, env: Env) {
  const claims = await verifyAccessToken(request, env);
  const email = claims.email!.trim().toLowerCase();
  const subject = claims.sub!;
  const existing = await env.DB.prepare(
    "SELECT id, email, full_name, auth_subject FROM users WHERE email = ? LIMIT 1",
  ).bind(email).first<{ id: string; email: string; full_name: string; auth_subject: string | null }>();

  if (existing) {
    if (existing.auth_subject && existing.auth_subject !== subject) {
      throw new AuthenticationError("This email is linked to a different identity");
    }
    await env.DB.prepare(
      "UPDATE users SET auth_subject = ?, full_name = ?, updated_at = ? WHERE id = ?",
    ).bind(subject, claims.name ?? claims.common_name ?? existing.full_name, new Date().toISOString(), existing.id).run();
    return { id: existing.id, email: existing.email, full_name: claims.name ?? claims.common_name ?? existing.full_name };
  }

  const bySubject = await env.DB.prepare(
    "SELECT id FROM users WHERE auth_subject = ? LIMIT 1",
  ).bind(subject).first<{ id: string }>();
  if (bySubject) throw new AuthenticationError("Identity is already linked to another account");

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO users (id, email, full_name, auth_subject, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', ?, ?)",
  ).bind(id, email, claims.name ?? claims.common_name ?? email, subject, now, now).run();
  return { id, email, full_name: claims.name ?? claims.common_name ?? email };
}

function slugify(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    if (url.pathname === "/" || url.pathname === "/health") {
      if (request.method !== "GET") return json({ ok: false, error: "Method not allowed" }, 405, cors);
      try {
        await env.DB.prepare("SELECT 1 AS ok").first();
        return json({ ok: true, service: SERVICE, stage: "access-auth-tenant-api", database: "connected" }, 200, cors);
      } catch {
        return json({ ok: false, service: SERVICE, error: "Database unavailable" }, 503, cors);
      }
    }

    if (url.pathname === "/v1") {
      return json({ ok: true, version: "v1", service: SERVICE }, 200, cors);
    }

    if (url.pathname === "/v1/me" && request.method === "GET") {
      try {
        const user = await resolveUser(request, env);
        const memberships = await env.DB.prepare(
          "SELECT t.id, t.name, t.slug, t.status, tm.role FROM tenant_members tm JOIN tenants t ON t.id = tm.tenant_id WHERE tm.user_id = ? AND tm.status = 'active' AND t.status IN ('trial','active') ORDER BY t.created_at",
        ).bind(user.id).all();
        return json({ ok: true, user, tenants: memberships.results ?? [] }, 200, cors);
      } catch (error) {
        return json({ ok: false, error: error instanceof AuthenticationError ? error.message : "Internal server error" }, error instanceof AuthenticationError ? 401 : 500, cors);
      }
    }

    if (url.pathname === "/v1/tenants" && request.method === "GET") {
      try {
        const user = await resolveUser(request, env);
        const result = await env.DB.prepare(
          "SELECT t.id, t.name, t.slug, t.status, tm.role FROM tenant_members tm JOIN tenants t ON t.id = tm.tenant_id WHERE tm.user_id = ? AND tm.status = 'active' ORDER BY t.created_at DESC",
        ).bind(user.id).all();
        return json({ ok: true, tenants: result.results ?? [] }, 200, cors);
      } catch (error) {
        return json({ ok: false, error: error instanceof AuthenticationError ? error.message : "Internal server error" }, error instanceof AuthenticationError ? 401 : 500, cors);
      }
    }

    if (url.pathname === "/v1/tenants" && request.method === "POST") {
      try {
        const user = await resolveUser(request, env);
        const body = await request.json() as { name?: unknown };
        const name = typeof body.name === "string" ? body.name.trim() : "";
        if (name.length < 2 || name.length > 100) {
          return json({ ok: false, error: "Business name must be between 2 and 100 characters" }, 400, cors);
        }

        const tenantId = crypto.randomUUID();
        const memberId = crypto.randomUUID();
        const profileId = crypto.randomUUID();
        const now = new Date().toISOString();
        const baseSlug = slugify(name) || "business";
        const slug = baseSlug + "-" + crypto.randomUUID().slice(0, 8);

        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO tenants (id, name, slug, status, created_at, updated_at) VALUES (?, ?, ?, 'trial', ?, ?)",
          ).bind(tenantId, name, slug, now, now),
          env.DB.prepare(
            "INSERT INTO tenant_members (id, tenant_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'owner', 'active', ?, ?)",
          ).bind(memberId, tenantId, user.id, now, now),
          env.DB.prepare(
            "INSERT INTO business_profiles (id, tenant_id, trading_name, country_code, currency_code, timezone, created_at, updated_at) VALUES (?, ?, ?, 'KE', 'KES', 'Africa/Nairobi', ?, ?)",
          ).bind(profileId, tenantId, name, now, now),
          env.DB.prepare(
            "INSERT INTO audit_events (id, tenant_id, actor_member_id, action, resource_type, resource_id, created_at) VALUES (?, ?, ?, 'tenant.created', 'tenant', ?, ?)",
          ).bind(crypto.randomUUID(), tenantId, memberId, tenantId, now),
        ]);

        return json({ ok: true, tenant: { id: tenantId, name, slug, status: "trial", role: "owner" } }, 201, cors);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to create business";
        const status = error instanceof AuthenticationError ? 401 : (error instanceof SyntaxError ? 400 : (message.includes("Business name") ? 400 : 500));
        return json({ ok: false, error: message }, status, cors);
      }
    }

    return json({ ok: false, error: "Not found" }, 404, cors);
  },
};
