import { createGoogleSheetsRepository } from "./sheets.js";
import { buildPushPayload } from "@block65/webcrypto-web-push";

const BATCH_SIZE = 10;
const MAX_CAMPAIGNS_PER_TICK = 5;

function campaignJson(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": origin || "*",
      "vary": "Origin"
    }
  });
}

function notificationUrl(value, env) {
  const base = (env.ALLOWED_ORIGIN || "https://7hasan.github.io").split(",")[0].trim();
  try {
    const target = new URL(value || "/CoffeeAsl/", base);
    const allowed = new URL(base);
    if (target.origin !== allowed.origin || !target.pathname.startsWith("/CoffeeAsl/")) {
      return (base.endsWith("/") ? base.slice(0, -1) : base) + "/CoffeeAsl/";
    }
    return target.href;
  } catch {
    return (base.endsWith("/") ? base.slice(0, -1) : base) + "/CoffeeAsl/";
  }
}

function validCampaignText(value, max) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

async function processCampaignBatch(campaignId, env, repository) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    throw new Error("VAPID settings are incomplete.");
  }

  const campaigns = await repository.getPushCampaigns();
  const campaign = campaigns.find(item => item.id === campaignId);
  if (!campaign || !["queued", "sending"].includes(campaign.status)) return campaign || null;

  const now = new Date().toISOString();
  if (campaign.scheduled_at && new Date(campaign.scheduled_at).getTime() > Date.now()) return campaign;

  await repository.updatePushCampaign(campaignId, {
    status: "sending",
    started_at: campaign.started_at || now,
    updated_at: now,
    error: ""
  });

  const [recipients, subscriptions] = await Promise.all([
    repository.getPushCampaignRecipients(campaignId),
    repository.getPushRows()
  ]);
  // Recover abandoned in-flight rows without resending them. This favors avoiding
  // duplicate customer notifications over silently retrying an uncertain delivery.
  const staleBefore = Date.now() - 10 * 60 * 1000;
  const staleProcessing = recipients.filter(item =>
    item.status === "processing" &&
    item.attempted_at &&
    Date.parse(item.attempted_at) <= staleBefore
  );
  if (staleProcessing.length) {
    await repository.updatePushCampaignRecipients(campaignId, staleProcessing.map(item => ({
      subscriptionId: item.subscription_id,
      status: "failed",
      httpStatus: "",
      error: "انقطعت عملية الإرسال قبل تأكيد النتيجة؛ لم تتم إعادة المحاولة تلقائيًا لتجنب تكرار الإشعار.",
      attemptedAt: item.attempted_at
    })));
  }

  const pending = recipients.filter(item => item.status === "queued").slice(0, BATCH_SIZE);
  const subscriptionById = new Map(subscriptions.map(item => [item.id, item]));
  const claimedAt = new Date().toISOString();

  // Persist the in-flight state before contacting push providers.
  if (pending.length) {
    await repository.updatePushCampaignRecipients(campaignId, pending.map(item => ({
      subscriptionId: item.subscription_id,
      status: "processing",
      httpStatus: "",
      error: "",
      attemptedAt: claimedAt
    })));
  }

  const updates = await Promise.all(pending.map(async recipient => {
    const attemptedAt = claimedAt;
    const stored = subscriptionById.get(recipient.subscription_id);
    if (!stored || stored.status !== "active") {
      return {
        subscriptionId: recipient.subscription_id,
        status: "failed",
        httpStatus: "",
        error: "الاشتراك غير نشط أو غير موجود.",
        attemptedAt
      };
    }

    try {
      const subscription = JSON.parse(stored.subscription_json);
      const payload = await buildPushPayload({
        data: {
          title: String(campaign.title).slice(0, 80),
          body: String(campaign.body).slice(0, 180),
          url: notificationUrl(campaign.url, env)
        },
        options: { ttl: 60, urgency: "normal" }
      }, subscription, {
        subject: env.VAPID_SUBJECT,
        publicKey: env.VAPID_PUBLIC_KEY,
        privateKey: env.VAPID_PRIVATE_KEY
      });
      const response = await fetch(subscription.endpoint, payload);
      if (response.status === 404 || response.status === 410) {
        await repository.updatePushStatus(recipient.subscription_id, "expired");
        return {
          subscriptionId: recipient.subscription_id,
          status: "failed",
          httpStatus: response.status,
          error: "انتهت صلاحية اشتراك الجهاز.",
          attemptedAt
        };
      }
      if (!response.ok) {
        return {
          subscriptionId: recipient.subscription_id,
          status: "failed",
          httpStatus: response.status,
          error: "رفض مزود الإشعارات الإرسال.",
          attemptedAt
        };
      }
      return {
        subscriptionId: recipient.subscription_id,
        status: "sent",
        httpStatus: response.status,
        error: "",
        attemptedAt
      };
    } catch (error) {
      console.error("Push campaign recipient failed", campaignId, recipient.subscription_id, error);
      return {
        subscriptionId: recipient.subscription_id,
        status: "failed",
        httpStatus: "",
        error: "تعذر إرسال الإشعار لهذا الجهاز.",
        attemptedAt
      };
    }
  }));

  await repository.updatePushCampaignRecipients(campaignId, updates);
  const refreshed = await repository.getPushCampaignRecipients(campaignId);
  const sent = refreshed.filter(item => item.status === "sent").length;
  const failed = refreshed.filter(item => item.status === "failed").length;
  const processed = sent + failed;
  const complete = processed >= Number(campaign.total || 0);

  return repository.updatePushCampaign(campaignId, {
    status: complete ? "completed" : "sending",
    sent,
    failed,
    processed,
    updated_at: new Date().toISOString(),
    completed_at: complete ? new Date().toISOString() : "",
    error: failed ? "بعض الأجهزة لم تستقبل الإشعار؛ راجع سجل الحملة." : ""
  });
}

export async function handlePushCampaignAdminRequest(request, env, repository, url, origin) {
  if (request.method === "GET" && url.pathname === "/v1/push/admin/campaigns") {
    const campaigns = await repository.getPushCampaigns();
    campaigns.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return campaignJson({ ok: true, campaigns }, 200, origin);
  }

  if (request.method === "POST" && url.pathname === "/v1/push/admin/campaigns") {
    const body = await request.json();
    const title = String(body?.title || "").trim();
    const message = String(body?.body || "").trim();
    if (!validCampaignText(title, 80) || !validCampaignText(message, 180)) {
      return campaignJson({ ok: false, error: "أدخل عنوانًا (حتى 80 حرفًا) ونصًا (حتى 180 حرفًا)." }, 400, origin);
    }
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
      return campaignJson({ ok: false, error: "إعدادات VAPID غير مكتملة على الخادم." }, 503, origin);
    }

    const requestedTime = body?.scheduledAt ? new Date(body.scheduledAt) : new Date();
    if (Number.isNaN(requestedTime.getTime())) {
      return campaignJson({ ok: false, error: "موعد الإرسال غير صالح." }, 400, origin);
    }
    if (requestedTime.getTime() > Date.now() + 90 * 24 * 60 * 60 * 1000) {
      return campaignJson({ ok: false, error: "يمكن جدولة الحملات خلال 90 يومًا فقط." }, 400, origin);
    }

    const active = (await repository.getPushRows()).filter(item => item.status === "active");
    const audience = body?.audience === "selected" ? "selected" : "all";
    let recipients = active;
    if (audience === "selected") {
      const requestedIds = Array.isArray(body?.recipientIds)
        ? [...new Set(body.recipientIds.map(value => String(value || "").trim()).filter(Boolean))]
        : [];
      if (!requestedIds.length || requestedIds.length > 5000 ||
          requestedIds.some(id => !/^[a-f0-9]{64}$/i.test(id))) {
        return campaignJson({ ok: false, error: "قائمة الأجهزة المحددة غير صالحة أو فارغة." }, 400, origin);
      }
      const activeById = new Map(active.map(item => [item.id, item]));
      const missing = requestedIds.filter(id => !activeById.has(id));
      if (missing.length) {
        return campaignJson({ ok: false, error: "تغيرت حالة بعض الأجهزة المحددة. حدّث القائمة ثم أعد المحاولة." }, 409, origin);
      }
      recipients = requestedIds.map(id => activeById.get(id));
    }
    if (!recipients.length) {
      return campaignJson({ ok: false, error: "لا توجد أجهزة نشطة لاستقبال الحملة." }, 409, origin);
    }

    const now = new Date().toISOString();
    const campaign = {
      id: crypto.randomUUID(),
      title,
      body: message,
      url: notificationUrl(body?.url, env),
      status: "queued",
      scheduled_at: requestedTime.toISOString(),
      created_at: now,
      updated_at: now,
      total: recipients.length,
      sent: 0,
      failed: 0,
      processed: 0,
      started_at: "",
      completed_at: "",
      error: ""
    };
    await repository.createPushCampaign(campaign, recipients.map(item => item.id));
    return campaignJson({
      ok: true,
      campaign,
      message: requestedTime.getTime() <= Date.now()
        ? "تم حفظ الحملة وستبدأ عملية الإرسال خلال دقيقة."
        : "تمت جدولة الحملة بنجاح."
    }, 201, origin);
  }

  const cancelPrefix = "/v1/push/admin/campaigns/";
  const cancelSuffix = "/cancel";
  const cancelPath = url.pathname;
  const campaignId = cancelPath.startsWith(cancelPrefix) && cancelPath.endsWith(cancelSuffix)
    ? cancelPath.slice(cancelPrefix.length, -cancelSuffix.length)
    : "";
  if (request.method === "POST" && /^[a-f0-9-]+$/i.test(campaignId)) {
    const campaign = (await repository.getPushCampaigns()).find(item => item.id === campaignId);
    if (!campaign) return campaignJson({ ok: false, error: "الحملة غير موجودة." }, 404, origin);
    if (campaign.status !== "queued") {
      return campaignJson({ ok: false, error: "لا يمكن إلغاء حملة بدأت عملية إرسالها." }, 409, origin);
    }
    const updated = await repository.updatePushCampaign(campaignId, {
      status: "cancelled",
      updated_at: new Date().toISOString()
    });
    return campaignJson({ ok: true, campaign: updated }, 200, origin);
  }

  return null;
}

let scheduledRunnerPromise = null;

export async function runDuePushCampaigns(env) {
  // Avoid overlapping scheduled batches inside the same warm Worker isolate.
  if (scheduledRunnerPromise) return scheduledRunnerPromise;
  scheduledRunnerPromise = runDuePushCampaignsOnce(env);
  try {
    return await scheduledRunnerPromise;
  } finally {
    scheduledRunnerPromise = null;
  }
}

async function runDuePushCampaignsOnce(env) {
  const repository = createCampaignRepository(env);
  const campaigns = await repository.getPushCampaigns();
  const now = Date.now();
  const due = campaigns
    .filter(item => ["queued", "sending"].includes(item.status) &&
      (!item.scheduled_at || new Date(item.scheduled_at).getTime() <= now))
    .sort((a, b) => String(a.scheduled_at).localeCompare(String(b.scheduled_at)))
    .slice(0, MAX_CAMPAIGNS_PER_TICK);

  for (const campaign of due) {
    try {
      await processCampaignBatch(campaign.id, env, repository);
    } catch (error) {
      console.error("Push campaign batch failed", campaign.id, error);
    }
  }
}

function createCampaignRepository(env) {
  return createGoogleSheetsRepository(env);
}
