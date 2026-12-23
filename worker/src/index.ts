export interface Env {
  DB: D1Database;
  ALLOWED_ORIGINS: string;
  STATS_API_TOKEN: string;
  UV_DAILY_SALT?: string;
}

interface TrackPayload {
  type?: unknown;
  path?: unknown;
  ref?: unknown;
  device?: unknown;
}

const MAX_TRACK_BODY_BYTES = 1024;
const BOT_UA_RE = /(bot|crawler|spider|slurp|lighthouse|headless|curl|wget|python-requests|go-http-client|uptime|pingdom)/i;
const VALID_DEVICES = new Set(["desktop", "mobile", "tablet"]);
const DAY_OFFSET_MS = 8 * 60 * 60 * 1000; // Asia/Shanghai (UTC+8)

function todayShanghai(offsetDays = 0): string {
  const now = new Date(Date.now() + DAY_OFFSET_MS + offsetDays * 86400000);
  return now.toISOString().slice(0, 10);
}

function parseAllowedOrigins(env: Env): string[] {
  return String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function corsHeaders(request: Request, env: Env, isAdminRoute: boolean): HeadersInit {
  const origin = (request.headers.get("Origin") || "").replace(/\/+$/, "");
  const allowed = parseAllowedOrigins(env);
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": isAdminRoute ? "GET, OPTIONS" : "POST, OPTIONS",
    "Access-Control-Allow-Headers": isAdminRoute ? "Authorization, Content-Type" : "Content-Type",
    "Access-Control-Max-Age": "86400"
  };
  if (origin && (allowed.includes(origin) || (isAdminRoute && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)))) {
    headers["Access-Control-Allow-Origin"] = origin;
  } else if (!isAdminRoute && allowed.length > 0) {
    headers["Access-Control-Allow-Origin"] = allowed[0];
  }
  return headers;
}

function jsonResponse(data: unknown, status = 200, extraHeaders: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const aDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(a)));
  const bDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(b)));
  if (aDigest.byteLength !== bDigest.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < aDigest.byteLength; i++) {
    diff |= aDigest[i] ^ bDigest[i];
  }
  return diff === 0;
}

async function isAuthorized(request: Request, env: Env): Promise<boolean> {
  const expected = env.STATS_API_TOKEN || "";
  if (!expected) return false;
  const auth = request.headers.get("Authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return constantTimeEqual(match[1].trim(), expected);
}

function normalizePath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let p = raw.trim().split(/[?#]/, 1)[0];
  if (!p.startsWith("/") || p.length > 200) return null;
  if (p.includes("..") || p.startsWith("/composer") || p.startsWith("/api")) return null;
  if (p.length > 1 && !p.endsWith("/")) p += "/";
  return p;
}

function normalizeRef(raw: unknown): string {
  if (typeof raw !== "string") return "direct";
  const cleaned = raw.trim().toLowerCase().replace(/^www\./, "").slice(0, 80);
  if (!cleaned || cleaned === "direct") return "direct";
  if (cleaned === "internal") return "internal";
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleaned) ? cleaned : "other";
}

function normalizeDevice(raw: unknown): string {
  const d = typeof raw === "string" ? raw.trim().toLowerCase() : "desktop";
  return VALID_DEVICES.has(d) ? d : "desktop";
}

async function computeVisitorHash(day: string, path: string, request: Request, env: Env): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") || "";
  const ua = request.headers.get("User-Agent") || "";
  const salt = env.UV_DAILY_SALT || env.STATS_API_TOKEN || "craig-blog-default-salt";
  const input = `${day}|${salt}|${ip}|${ua}|${path}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function readBoundedJson(request: Request, maxBytes: number): Promise<TrackPayload | null> {
  const contentLen = Number(request.headers.get("Content-Length") || "0");
  if (contentLen > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(merged));
    return parsed && typeof parsed === "object" ? (parsed as TrackPayload) : null;
  } catch {
    return null;
  }
}

async function handleTrack(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const headers = corsHeaders(request, env, false);
  const origin = (request.headers.get("Origin") || "").replace(/\/+$/, "");
  const allowed = parseAllowedOrigins(env);
  if (origin && allowed.length > 0 && !allowed.includes(origin)) {
    return jsonResponse({ ok: false, message: "origin_not_allowed" }, 403, headers);
  }

  const ua = request.headers.get("User-Agent") || "";
  if (BOT_UA_RE.test(ua) || request.headers.get("DNT") === "1") {
    return new Response(null, { status: 204, headers });
  }

  const payload = await readBoundedJson(request, MAX_TRACK_BODY_BYTES);
  if (!payload) {
    return jsonResponse({ ok: false, message: "invalid_payload" }, 400, headers);
  }

  const type = payload.type === "unlock" ? "unlock" : payload.type === "view" ? "view" : null;
  const path = normalizePath(payload.path);
  if (!type || !path) {
    return jsonResponse({ ok: false, message: "invalid_event" }, 400, headers);
  }

  const day = todayShanghai();
  if (type === "unlock") {
    await env.DB.prepare(
      `INSERT INTO daily_page_views (day, path, views, uniques, unlocks)
       VALUES (?, ?, 0, 0, 1)
       ON CONFLICT(day, path) DO UPDATE SET unlocks = unlocks + 1`
    ).bind(day, path).run();
    console.log(JSON.stringify({ event: "track", type, path, day }));
    return new Response(null, { status: 204, headers });
  }

  const ref = normalizeRef(payload.ref);
  const device = normalizeDevice(payload.device);
  const visitorHash = await computeVisitorHash(day, path, request, env);

  const insertHash = await env.DB.prepare(
    `INSERT OR IGNORE INTO daily_visitor_hashes (day, path, visitor_hash) VALUES (?, ?, ?)`
  ).bind(day, path, visitorHash).run();
  const isUnique = (insertHash.meta?.changes || 0) > 0 ? 1 : 0;

  const stmts: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO daily_page_views (day, path, views, uniques, unlocks)
       VALUES (?, ?, 1, ?, 0)
       ON CONFLICT(day, path) DO UPDATE SET views = views + 1, uniques = uniques + ?`
    ).bind(day, path, isUnique, isUnique),
    env.DB.prepare(
      `INSERT INTO daily_devices (day, device, visits)
       VALUES (?, ?, 1)
       ON CONFLICT(day, device) DO UPDATE SET visits = visits + 1`
    ).bind(day, device)
  ];

  if (ref !== "internal") {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO daily_referrers (day, domain, visits)
         VALUES (?, ?, 1)
         ON CONFLICT(day, domain) DO UPDATE SET visits = visits + 1`
      ).bind(day, ref)
    );
  }

  await env.DB.batch(stmts);

  // Prune ephemeral UV dedup hashes older than 2 days in the background
  const pruneBefore = todayShanghai(-2);
  ctx.waitUntil(
    env.DB.prepare(`DELETE FROM daily_visitor_hashes WHERE day < ?`).bind(pruneBefore).run().catch((err) => {
      console.error(JSON.stringify({ event: "prune_error", message: String(err) }));
    })
  );

  console.log(JSON.stringify({ event: "track", type, path, day, isUnique, device }));
  return new Response(null, { status: 204, headers });
}

async function handleStats(request: Request, env: Env, url: URL): Promise<Response> {
  const headers = corsHeaders(request, env, true);
  if (!(await isAuthorized(request, env))) {
    return jsonResponse({ ok: false, message: "unauthorized" }, 401, headers);
  }

  const rangeRaw = url.searchParams.get("range") || "30d";
  const days = rangeRaw === "7d" ? 7 : rangeRaw === "90d" ? 90 : rangeRaw === "all" ? 3650 : 30;
  const startDay = todayShanghai(-(days - 1));

  const [totalsRes, seriesRes, topPagesRes, refsRes, devicesRes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT COALESCE(SUM(views), 0) AS views,
              COALESCE(SUM(uniques), 0) AS uniques,
              COALESCE(SUM(unlocks), 0) AS unlocks
       FROM daily_page_views WHERE day >= ?`
    ).bind(startDay),
    env.DB.prepare(
      `SELECT day,
              COALESCE(SUM(views), 0) AS pv,
              COALESCE(SUM(uniques), 0) AS uv,
              COALESCE(SUM(unlocks), 0) AS unlocks
       FROM daily_page_views WHERE day >= ?
       GROUP BY day ORDER BY day ASC`
    ).bind(startDay),
    env.DB.prepare(
      `SELECT path,
              SUM(views) AS views,
              SUM(uniques) AS uniques,
              SUM(unlocks) AS unlocks
       FROM daily_page_views WHERE day >= ?
       GROUP BY path ORDER BY views DESC LIMIT 50`
    ).bind(startDay),
    env.DB.prepare(
      `SELECT domain, SUM(visits) AS visits
       FROM daily_referrers WHERE day >= ?
       GROUP BY domain ORDER BY visits DESC LIMIT 10`
    ).bind(startDay),
    env.DB.prepare(
      `SELECT device, SUM(visits) AS visits
       FROM daily_devices WHERE day >= ?
       GROUP BY device ORDER BY visits DESC`
    ).bind(startDay)
  ]);

  const totalsRow = (totalsRes.results[0] as { views: number; uniques: number; unlocks: number } | undefined) || {
    views: 0,
    uniques: 0,
    unlocks: 0
  };

  const seriesMap = new Map<string, { day: string; pv: number; uv: number; unlocks: number }>();
  for (const row of seriesRes.results as Array<{ day: string; pv: number; uv: number; unlocks: number }>) {
    seriesMap.set(row.day, row);
  }
  const filledSeries: Array<{ day: string; pv: number; uv: number; unlocks: number }> = [];
  if (rangeRaw !== "all") {
    for (let i = days - 1; i >= 0; i--) {
      const day = todayShanghai(-i);
      filledSeries.push(seriesMap.get(day) || { day, pv: 0, uv: 0, unlocks: 0 });
    }
  } else {
    filledSeries.push(...(seriesRes.results as Array<{ day: string; pv: number; uv: number; unlocks: number }>));
  }

  return jsonResponse(
    {
      ok: true,
      range: rangeRaw,
      startDay,
      totals: totalsRow,
      series: filledSeries,
      pages: topPagesRes.results,
      referrers: refsRes.results,
      devices: devicesRes.results
    },
    200,
    headers
  );
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const isAdminRoute = url.pathname === "/api/stats";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env, isAdminRoute) });
    }

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return jsonResponse({ ok: true, service: "craig-blog-stats", date: todayShanghai() }, 200, corsHeaders(request, env, true));
      }
      if (url.pathname === "/api/track" && request.method === "POST") {
        return await handleTrack(request, env, ctx);
      }
      if (url.pathname === "/api/stats" && request.method === "GET") {
        return await handleStats(request, env, url);
      }
      return jsonResponse({ ok: false, message: "not_found" }, 404, corsHeaders(request, env, true));
    } catch (error) {
      console.error(JSON.stringify({ event: "worker_error", path: url.pathname, message: String(error) }));
      return jsonResponse({ ok: false, message: "internal_error" }, 500, corsHeaders(request, env, isAdminRoute));
    }
  }
} satisfies ExportedHandler<Env>;
