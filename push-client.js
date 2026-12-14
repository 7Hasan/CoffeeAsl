(() => {
  const params = new URLSearchParams(location.search);
  if (params.get("push-test") !== "1") return;
  const modal = document.getElementById("aslPushTestModal");
  const enable = document.getElementById("aslPushTestEnable");
  const close = document.getElementById("aslPushTestClose");
  const status = document.getElementById("aslPushTestStatus");
  const API = "https://asl-coffee-api.ese37522.workers.dev";
  if (!modal || !enable || !status) return;
  modal.hidden = false;
  const setStatus = (message, kind = "info") => { status.textContent = message; status.dataset.type = kind; };
  const decodeKey = value => {
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, char => char.charCodeAt(0));
  };
  const sameBytes = (a, b) => !!a && !!b && a.length === b.length && a.every((value, index) => value === b[index]);

  if (!window.isSecureContext || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    setStatus("هذا المتصفح أو الاتصال الحالي لا يدعم Web Push الآمن.", "error");
    enable.disabled = true;
    return;
  }
  close?.addEventListener("click", () => { modal.hidden = true; });
  enable.addEventListener("click", async () => {
    enable.disabled = true;
    enable.textContent = "جارٍ تفعيل إشعارات الاختبار…";
    setStatus("نتحقق من دعم المتصفح ونجهز الاشتراك…");
    try {
      let permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error(permission === "denied"
        ? "إذن الإشعارات مرفوض من إعدادات المتصفح. اسمح به ثم أعد المحاولة."
        : "لم يتم منح إذن الإشعارات.");
      const keyResponse = await fetch(API + "/v1/push/public-key", { cache: "no-store" });
      const keyResult = await keyResponse.json();
      if (!keyResponse.ok || !keyResult?.ok || !keyResult.publicKey) throw new Error(keyResult?.error || "تعذر جلب مفتاح الإشعارات من الخادم.");
      const registration = await navigator.serviceWorker.ready;
      if (!registration.pushManager) throw new Error("PushManager غير متاح لهذا التسجيل.");
      const applicationServerKey = decodeKey(keyResult.publicKey);
      let subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const currentKey = subscription.options?.applicationServerKey;
        if (!sameBytes(currentKey ? new Uint8Array(currentKey) : null, applicationServerKey)) {
          const replace = window.confirm("يوجد اشتراك إشعارات سابق على هذا الجهاز (قد يكون من النظام القديم).\n\nاستبداله سيلغي الاشتراك السابق على هذا الجهاز فقط، ولن يحذف بياناته من النظام القديم. هل تريد المتابعة؟");
          if (!replace) throw new Error("أوقفنا الاستبدال كما طلبت. لم نغيّر الاشتراك السابق.");
          const removed = await subscription.unsubscribe();
          if (!removed) throw new Error("لم ينجح إلغاء الاشتراك السابق؛ لم ننشئ اشتراكًا جديدًا.");
          subscription = null;
        }
      }
      if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      const saveResponse = await fetch(API + "/v1/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subscription: subscription.toJSON(), userAgent: navigator.userAgent })
      });
      const saveResult = await saveResponse.json();
      if (!saveResponse.ok || !saveResult?.ok) throw new Error(saveResult?.error || "تعذر حفظ اشتراك هذا الجهاز في قاعدة البيانات.");
      setStatus("تم تسجيل هذا الجهاز في نظام إشعارات أصل الجديد. انتقل إلى لوحة الإدارة لإرسال إشعار تجريبي.", "success");
      enable.textContent = "تم تسجيل الجهاز";
    } catch (error) {
      setStatus(error?.message || "تعذر إكمال اختبار الإشعارات.", "error");
      enable.disabled = false;
      enable.textContent = "إعادة المحاولة";
    }
  });
})();
