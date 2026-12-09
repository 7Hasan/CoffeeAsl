import { createGoogleSheetsRepository } from "./sheets.js";

const json = (data, status = 200, origin = "*") => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
    "vary": "Origin"
  }
});

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  const configured = (env.ALLOWED_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
  return configured.includes(origin) ? origin : "";
}

export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request, env);
    if (request.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,authorization",
        "access-control-max-age": "86400",
        "vary": "Origin"
      }});
    }

    if (!origin && request.headers.has("Origin")) {
      return json({ ok: false, error: "Origin not allowed." }, 403, "null");
    }

    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "asl-coffee-api", version: "0.1.0", database: "google-sheets" }, 200, origin || "*");
    }

    if (request.method === "GET" && (url.pathname === "/v1/catalog" ||
        (url.pathname === "/api" && url.searchParams.get("action") === "publicCatalog"))) {
      try {
        const repository = createGoogleSheetsRepository(env);
        const data = await repository.getPublicCatalog();
        return json({ ok: true, data }, 200, origin || "*");
      } catch (error) {
        console.error("Catalog request failed", error);
        return json({ ok: false, error: "تعذر تحميل كتالوج المنتجات حاليًا." }, 502, origin || "*");
      }
    }

    return json({ ok: false, error: "Not found." }, 404, origin || "*");
  }
};
