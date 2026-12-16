import { buildPushPayload } from "@block65/webcrypto-web-push";
import { createGoogleSheetsRepository } from "./sheets.js";
import { handlePushCampaignAdminRequest, runDuePushCampaigns } from "./campaigns.js";

const json = (data, status = 200, origin = "*", cacheControl = "no-store") => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": cacheControl,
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

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function authorized(request, env) {
  const expected = String(env.PUSH_ADMIN_TOKEN || "").trim();
  const supplied = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!expected || !supplied) return false;
  const [a, b] = await Promise.all([sha256(expected), sha256(supplied)]);
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function validSubscription(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  if (typeof value.endpoint !== "string" || value.endpoint.length > 2048) return false;
  try {
    const endpoint = new URL(value.endpoint);
    if (endpoint.protocol !== "https:") return false;
  } catch { return false; }
  return !!(value.keys && typeof value.keys.p256dh === "string" &&
    typeof value.keys.auth === "string" && value.keys.p256dh.length < 500 &&
    value.keys.auth.length < 200);
}

function safeNotificationUrl(value, env) {
  const base = (env.ALLOWED_ORIGIN || "https://7hasan.github.io").split(",")[0].trim();
  try {
    const target = new URL(value || "/CoffeeAsl/", base);
    const allowed = new URL(base);
    if (target.origin !== allowed.origin || !target.pathname.startsWith("/CoffeeAsl/")) {
      return base.replace(/\/$/, "") + "/CoffeeAsl/";
    }
    return target.href;
  } catch {
    return base.replace(/\/$/, "") + "/CoffeeAsl/";
  }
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
    const repository = () => createGoogleSheetsRepository(env);

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "asl-coffee-api", version: "0.2.0", database: "google-sheets" }, 200, origin || "*");
    }

    if (request.method === "GET" && url.pathname === "/v1/catalog") {
      try {
        const data = await repository().getPublicCatalog();
        return json({ ok: true, data }, 200, origin || "*", "public, max-age=0, s-maxage=180");
      } catch (error) {
        console.error("Catalog request failed", error);
        return json({ ok: false, error: "تعذر تحميل كتالوج المنتجات حاليًا." }, 502, origin || "*");
      }
    }

    if (request.method === "GET" && url.pathname === "/api" && url.searchParams.get("action") === "publicCatalog") {
      try {
        const data = await repository().getPublicCatalog();
        return json({ ok: true, data }, 200, origin || "*", "public, max-age=0, s-maxage=180");
      } catch (error) {
        console.error("Catalog request failed", error);
        return json({ ok: false, error: "تعذر تحميل كتالوج المنتجات حاليًا." }, 502, origin || "*");
      }
    }

    if (request.method === "GET" && url.pathname === "/v1/push/public-key") {
      if (!env.VAPID_PUBLIC_KEY) return json({ ok: false, error: "Push public key is not configured." }, 503, origin || "*");
      return json({ ok: true, publicKey: env.VAPID_PUBLIC_KEY }, 200, origin || "*");
    }

    if (request.method === "POST" && url.pathname === "/v1/push/subscribe") {
      try {
        const contentLength = Number(request.headers.get("content-length") || 0);
        if (contentLength > 12000) return json({ ok: false, error: "حجم بيانات الاشتراك أكبر من المسموح." }, 413, origin || "*");
        const body = await request.json();
        const subscription = body?.subscription || body;
        if (!validSubscription(subscription)) {
          return json({ ok: false, error: "بيانات اشتراك الإشعارات غير مكتملة أو غير صالحة." }, 400, origin || "*");
        }
        const id = await sha256(subscription.endpoint);
        const saved = await repository().savePushSubscription(
          id, subscription, request.headers.get("user-agent") || body?.userAgent || ""
        );
        return json({ ok: true, subscriptionId: saved.id, status: saved.status }, 201, origin || "*");
      } catch (error) {
        console.error("Push subscription save failed", error);
        return json({ ok: false, error: "تعذر حفظ اشتراك الإشعارات حاليًا." }, 502, origin || "*");
      }
    }

    if (url.pathname.startsWith("/v1/push/admin/")) {
      if (!await authorized(request, env)) {
        return json({ ok: false, error: "غير مصرح بالوصول إلى إدارة الإشعارات." }, 401, origin || "*");
      }

      const campaignResponse = await handlePushCampaignAdminRequest(
        request, env, repository(), url, origin
      );
      if (campaignResponse) return campaignResponse;

      if (request.method === "GET" && url.pathname === "/v1/push/admin/subscriptions") {
        try {
          const rows = await repository().getPushRows();
          const subscriptions = rows.map(row => ({
            subscriptionId: row.id,
            status: row.status,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            userAgent: row.user_agent
          }));
          return json({
            ok: true,
            total: subscriptions.length,
            active: subscriptions.filter(row => row.status === "active").length,
            subscriptions
          }, 200, origin || "*");
        } catch (error) {
          console.error("Push subscription list failed", error);
          return json({ ok: false, error: "تعذر جلب اشتراكات الإشعارات." }, 502, origin || "*");
        }
      }

      if (request.method === "POST" && url.pathname === "/v1/push/admin/send-test") {
        try {
          const body = await request.json();
          const id = String(body?.subscriptionId || "");
          const title = String(body?.title || "اختبار إشعارات أصل").trim().slice(0, 80);
          const message = String(body?.body || body?.message || "تم تفعيل إشعارات أصل بنجاح.").trim().slice(0, 180);
          if (!/^[a-f0-9]{64}$/.test(id) || !title || !message) {
            return json({ ok: false, error: "بيانات الإشعار التجريبي غير صالحة." }, 400, origin || "*");
          }
          if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
            return json({ ok: false, error: "إعدادات VAPID غير مكتملة على الخادم." }, 503, origin || "*");
          }
          const rows = await repository().getPushRows();
          const row = rows.find(item => item.id === id && item.status === "active");
          if (!row) return json({ ok: false, error: "لم يتم العثور على اشتراك نشط بهذا المعرّف." }, 404, origin || "*");
          const subscription = JSON.parse(row.subscription_json);
          const payload = await buildPushPayload({
            data: {
              title,
              body: message,
              url: safeNotificationUrl(body?.url, env)
            },
            options: { ttl: 60, urgency: "normal" }
          }, subscription, {
            subject: env.VAPID_SUBJECT,
            publicKey: env.VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY
          });
          const response = await fetch(subscription.endpoint, payload);
          if (response.status === 404 || response.status === 410) {
            await repository().updatePushStatus(id, "expired");
            return json({ ok: false, error: "انتهت صلاحية اشتراك هذا الجهاز. أعد تفعيله من صفحة الاختبار." }, 410, origin || "*");
          }
          if (!response.ok) {
            return json({ ok: false, error: "رفض مزود الإشعارات الإرسال (HTTP " + response.status + ")." }, 502, origin || "*");
          }
          return json({ ok: true, sent: true, subscriptionId: id }, 200, origin || "*");
        } catch (error) {
          console.error("Push test delivery failed", error);
          return json({ ok: false, error: "تعذر إرسال الإشعار التجريبي." }, 502, origin || "*");
        }
      }
    }

    return json({ ok: false, error: "Not found." }, 404, origin || "*");
  },

  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runDuePushCampaigns(env).catch(error => {
      console.error("Scheduled push campaign runner failed", error);
    }));
  }
};
