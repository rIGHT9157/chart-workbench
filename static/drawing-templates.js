// Trading Platform passes serialized drawing properties through its save/load adapter.
window.tvDrawingTemplates = (() => {
  const endpoint = "/api/chart/settings";
  const snapshots = new Map();
  let pending = Promise.resolve();

  function serialize(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }

  function prefix(tool) {
    return "drawing-template.v1/" + encodeURIComponent(tool) + "/";
  }

  async function read(tool) {
    const response = await fetch(endpoint, {cache: "no-store"});
    const data = await response.json();
    if (!response.ok || data.s !== "ok" || !data.settings || typeof data.settings !== "object") {
      throw Error("无法读取绘图模板");
    }
    const start = prefix(tool);
    const templates = new Map();
    for (const [key, value] of Object.entries(data.settings)) {
      if (key.startsWith(start)) templates.set(decodeURIComponent(key.slice(start.length)), value);
    }
    snapshots.set(tool, templates);
    return templates;
  }

  async function write(tool, name, value) {
    const templates = snapshots.get(tool) || await read(tool);
    const key = prefix(tool) + encodeURIComponent(name);
    const base = templates.get(name) ?? null;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({changes: {[key]: {base, value}}}),
    });
    if (response.status === 409) {
      throw Error("另一页面已修改此绘图模板，请重新加载后再试");
    }
    const result = await response.json();
    if (!response.ok || result.s !== "ok") throw Error("无法保存绘图模板");
    if (value === null) templates.delete(name);
    else templates.set(name, value);
  }

  return {
    getDrawingTemplates(tool) {
      return serialize(async () => Array.from((await read(tool)).keys()));
    },
    loadDrawingTemplate(tool, name) {
      return serialize(async () => {
        const templates = await read(tool);
        if (!templates.has(name)) throw Error("该绘图模板已删除");
        return templates.get(name);
      });
    },
    saveDrawingTemplate(tool, name, content) {
      return serialize(() => write(tool, name, content));
    },
    removeDrawingTemplate(tool, name) {
      return serialize(() => write(tool, name, null));
    },
    // The built-in theme picker also queries the adapter. Its default list is empty.
    async getAllChartTemplates() { return []; },
  };
})();
