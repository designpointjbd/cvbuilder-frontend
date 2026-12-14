/**
 * Cloudflare Worker edge for the Europass CV Builder.
 *
 * Static assets under /static/* are served from the ASSETS bundle (see
 * `scripts/sync-static.mjs`). Everything else is reverse-proxied to the Django
 * origin, so sessions, CSRF and admin keep working exactly as they do locally.
 *
 * Environment:
 *   DJANGO_ORIGIN  https://<django-host>  (required in production)
 */

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "same-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
]);

const RESPONSE_HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "alt-svc",
]);

function originOf(env) {
  return (env.DJANGO_ORIGIN || "").trim().replace(/\/+$/, "");
}

function withSecurityHeaders(headers) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return headers;
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: withSecurityHeaders(
      new Headers({ "content-type": "application/json; charset=utf-8" }),
    ),
  });
}

/** Keep redirects on the public host instead of leaking the origin URL. */
function rewriteLocation(location, origin, requestUrl) {
  if (!location) return location;
  try {
    const target = new URL(location, requestUrl);
    const originUrl = new URL(origin);
    const publicUrl = new URL(requestUrl);

    if (target.origin === originUrl.origin) {
      target.protocol = publicUrl.protocol;
      target.host = publicUrl.host;
      return target.toString();
    }
  } catch {
    // Not an absolute URL we understand — leave it untouched.
  }
  return location;
}

async function proxy(request, env, url) {
  const origin = originOf(env);
  if (!origin) {
    return json(
      {
        error: "DJANGO_ORIGIN is not configured on this Worker.",
        hint: "Run: wrangler secret put DJANGO_ORIGIN",
      },
      500,
    );
  }

  const target = new URL(url.pathname + url.search, origin);

  const headers = new Headers(request.headers);
  for (const name of HOP_BY_HOP) headers.delete(name);

  const clientIp = request.headers.get("cf-connecting-ip");
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));
  headers.set("x-forwarded-host", url.host);
  headers.set("x-forwarded-for", clientIp || request.headers.get("x-forwarded-for") || "");
  if (clientIp) headers.set("x-real-ip", clientIp);

  const proxied = new Request(target.toString(), {
    method: request.method,
    headers,
    body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
    redirect: "manual",
  });

  let response;
  try {
    response = await fetch(proxied);
  } catch (error) {
    return json(
      { error: "Upstream unreachable", detail: String(error && error.message ? error.message : error) },
      502,
    );
  }

  const responseHeaders = new Headers(response.headers);
  for (const name of RESPONSE_HOP_BY_HOP) responseHeaders.delete(name);
  const location = responseHeaders.get("location");
  if (location) {
    responseHeaders.set("location", rewriteLocation(location, origin, request.url));
  }
  withSecurityHeaders(responseHeaders);

  // Static assets and media are immutable in practice; HTML must stay fresh.
  if (url.pathname.startsWith("/static/") && !responseHeaders.has("cache-control")) {
    responseHeaders.set("cache-control", "public, max-age=3600, stale-while-revalidate=86400");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/__edge/health") {
      return json({
        status: "ok",
        edge: true,
        origin: originOf(env) ? "configured" : "missing",
      });
    }

    return proxy(request, env, url);
  },
};
