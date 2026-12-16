(() => {
  const API = "https://asl-coffee-api.ese37522.workers.dev";
  const TOKEN_KEY = "asl_push_admin_token_v1";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  const statusLabels = {
    queued: "بانتظار الإرسال",
    sending: "جارٍ الإرسال",
    completed: "اكتملت",
    cancelled: "ملغاة",
    failed: "فشلت"
  };

  function setStatus(message, type = "info") {
    const node = $("pushCampaignStatus");
    if (!node) return;
    node.textContent = message;
    node.dataset.type = type;
  }

  async function request(path, options = {}) {
    const token = (sessionStorage.getItem(TOKEN_KEY) || $("pushAdminToken")?.value || "").trim();
    if (!token) throw new Error("أدخل رمز PUSH_ADMIN_TOKEN أولاً.");
    const response = await fetch(API + path, {
      ...options,
      headers: {
        ...(options.headers || {}),
        authorization: "Bearer " + token,
        ...(options.body ? { "content-type": "application/json" } : {})
      },
      cache: "no-store"
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || ("تعذر تنفيذ الطلب (" + response.status + ")"));
    return result;
  }

  function dateLabel(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("ar-YE", { dateStyle: "short", timeStyle: "short" });
  }

  function renderCampaigns(campaigns) {
    const table = $("pushCampaignsTable");
    if (!table) return;
    if (!campaigns.length) {
      table.innerHTML = '<tr><td colspan="7" class="empty">لا توجد حملات حتى الآن.</td></tr>';
      return;
    }
    table.innerHTML = campaigns.map(campaign => {
      const status = String(campaign.status || "queued");
      const canCancel = status === "queued";
      return '<tr>' +
        '<td><div class="campaign-title">' + esc(campaign.title) + '</div><small class="campaign-sub">' + esc(campaign.body) + '</small></td>' +
        '<td>' + esc(dateLabel(campaign.scheduled_at)) + '</td>' +
        '<td class="campaign-count">' + Number(campaign.total || 0) + '</td>' +
        '<td class="campaign-count">' + Number(campaign.sent || 0) + '</td>' +
        '<td class="campaign-count">' + Number(campaign.failed || 0) + '</td>' +
        '<td><span class="campaign-status ' + esc(status) + '">' + esc(statusLabels[status] || status) + '</span></td>' +
        '<td>' + (canCancel ? '<button type="button" data-cancel-campaign="' + esc(campaign.id) + '">إلغاء</button>' : "—") + '</td>' +
      '</tr>';
    }).join("");
  }

  async function loadCampaigns() {
    try {
      const result = await request("/v1/push/admin/campaigns");
      renderCampaigns(result.campaigns || []);
    } catch (error) {
      if ((sessionStorage.getItem(TOKEN_KEY) || $("pushAdminToken")?.value || "").trim()) {
        setStatus("تعذر تحميل سجل الحملات: " + error.message, "error");
      }
    }
  }

  $("pushCampaignForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("pushCampaignSubmit");
    const title = $("pushCampaignTitle").value.trim();
    const body = $("pushCampaignBody").value.trim();
    const url = $("pushCampaignUrl").value.trim();
    const localSchedule = $("pushCampaignSchedule").value;
    let scheduledAt = null;

    if (localSchedule) {
      const date = new Date(localSchedule);
      if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
        setStatus("موعد الجدولة يجب أن يكون في المستقبل.", "error");
        return;
      }
      scheduledAt = date.toISOString();
    }

    const confirmation = scheduledAt
      ? "تأكيد جدولة الحملة إلى جميع الأجهزة النشطة في الموعد المحدد؟"
      : "تأكيد إنشاء حملة وإرسالها إلى جميع الأجهزة النشطة خلال دقيقة تقريبًا؟";
    if (!window.confirm(confirmation)) return;

    button.disabled = true;
    setStatus("جارٍ حفظ الحملة في قائمة الإرسال…", "info");
    try {
      const result = await request("/v1/push/admin/campaigns", {
        method: "POST",
        body: JSON.stringify({ title, body, url, scheduledAt })
      });
      setStatus(result.message || "تم حفظ الحملة.", "success");
      $("pushCampaignForm").reset();
      $("pushCampaignUrl").value = "https://7hasan.github.io/CoffeeAsl/";
      await loadCampaigns();
    } catch (error) {
      setStatus("تعذر إنشاء الحملة: " + error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  $("refreshPushCampaigns")?.addEventListener("click", loadCampaigns);
  $("pushAdminToken")?.addEventListener("change", loadCampaigns);
  document.querySelector('[data-tab="push"]')?.addEventListener("click", loadCampaigns);

  $("pushCampaignsTable")?.addEventListener("click", async event => {
    const button = event.target.closest("[data-cancel-campaign]");
    if (!button) return;
    const id = button.dataset.cancelCampaign;
    if (!window.confirm("هل تريد إلغاء هذه الحملة قبل بدء الإرسال؟")) return;
    button.disabled = true;
    try {
      await request("/v1/push/admin/campaigns/" + encodeURIComponent(id) + "/cancel", {
        method: "POST",
        body: JSON.stringify({})
      });
      setStatus("تم إلغاء الحملة.", "success");
      await loadCampaigns();
    } catch (error) {
      setStatus("تعذر إلغاء الحملة: " + error.message, "error");
      button.disabled = false;
    }
  });
})();
