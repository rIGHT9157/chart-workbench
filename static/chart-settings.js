// TradingView calls these settings callbacks synchronously, including from its chart iframe.
window.tvLoadChartSettings = async function () {
  const url = "/api/chart/settings";
  const notice = document.getElementById("chart-settings-notice");
  function report(message, label, action) {
    notice.querySelector("span").textContent = message;
    const button = notice.querySelector("button");
    button.textContent = label;
    button.onclick = action;
    notice.hidden = false;
  }
  let settings;
  try {
    const response = await fetch(url, {cache: "no-store"});
    const data = await response.json();
    if (!response.ok || data.s !== "ok" || !data.settings || typeof data.settings !== "object" ||
        Array.isArray(data.settings) || Object.values(data.settings).some(value => typeof value !== "string")) {
      throw Error("invalid settings response");
    }
    settings = data.settings;
  } catch (_) {
    // Keep the browser's own settings if the server's current values could not be verified.
    report("暂时无法读取服务器图表偏好，本页使用浏览器设置。", "重新加载", () => location.reload());
    return undefined;
  }
  const initialSettings = Object.assign(Object.create(null), settings);
  const confirmed = new Map(Object.entries(settings));
  const pending = new Map();
  const conflicts = new Map();
  const random = crypto.getRandomValues(new Uint32Array(4));
  const client = Array.from(random, n => n.toString(16).padStart(8, "0")).join("");
  let sequence = 0, inFlight = false, timer;

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }
  function record(key, value) {
    if (value === null) delete initialSettings[key];
    else initialSettings[key] = value;
    if (!pending.has(key) && (confirmed.get(key) ?? null) === value) return;
    pending.set(key, value);
    // The settings dialog can update these defaults without placing an undo command.
    // The open chart also serializes its own copy of them in its layout.
    if (key === "chartproperties" || key.startsWith("chartproperties.") || key === "sessions" || key === "current_theme.name") {
      window.dispatchEvent(new Event("tv-chart-appearance-changed"));
    }
    schedule(25);
  }
  function batch() {
    const changes = Object.create(null);
    for (const [key, value] of pending) {
      if (!conflicts.has(key)) changes[key] = {base: confirmed.get(key) ?? null, value};
    }
    return Object.keys(changes).length ? {client, sequence: ++sequence, changes} : null;
  }
  function showConflicts() {
    report("另一页面已修改同一项图表偏好。刷新可加载服务器设置。", "保存本页设置", () => {
      if (!window.confirm("用本页的图表偏好替换发生冲突的设置项？")) return;
      for (const [key, value] of conflicts) confirmed.set(key, value);
      conflicts.clear();
      void flush();
    });
  }
  async function flush() {
    if (inFlight) return;
    const request = batch();
    if (!request) return;
    inFlight = true;
    let retryDelay = 0;
    try {
      const blob = new Blob([JSON.stringify(request)], {type: "application/json"});
      const response = await fetch(url, {method: "POST", body: blob, keepalive: blob.size < 60000});
      const data = await response.json();
      if (response.status === 409 && data.conflicts) {
        for (const [key, value] of Object.entries(data.conflicts)) conflicts.set(key, value);
        showConflicts();
      } else {
        if (!response.ok || data.s !== "ok") throw Error("save failed");
        for (const [key, change] of Object.entries(request.changes)) {
          confirmed.set(key, change.value);
          if (pending.get(key) === change.value) pending.delete(key);
        }
        if (conflicts.size) showConflicts();
        else notice.hidden = true;
      }
    } catch (_) {
      report("图表偏好尚未保存到服务器。", "重试", flush);
      retryDelay = 3000;
    } finally {
      inFlight = false;
      if ([...pending.keys()].some(key => !conflicts.has(key))) schedule(retryDelay);
    }
  }
  window.addEventListener("online", flush);
  document.addEventListener("visibilitychange", () => { if (document.hidden) void flush(); });
  window.addEventListener("pagehide", () => {
    const request = batch();
    if (request) navigator.sendBeacon(url, new Blob([JSON.stringify(request)], {type: "application/json"}));
  });
  return {initialSettings, setValue: (key, value) => record(key, String(value)), removeValue: key => record(key, null)};
};
