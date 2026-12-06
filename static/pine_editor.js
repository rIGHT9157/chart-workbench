// Attach a local chart tool to the same-origin Trading Platform v31.1 widgetbar.
(() => {
  "use strict";
  const instances = new WeakMap();
  const railSelector = '[data-name="right-toolbar"]';
  const treeSelector = railSelector + ' button[data-name="object_tree"]';
  const icon = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" fill="none">' +
    '<path d="M4 17 13 4l9 13-4.8 1.7-4.3-2.9-9.2 4.9 2.7-4.4" ' +
    'stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function attach({ container, panel, onToggle, onClose }) {
    if (instances.has(panel)) return instances.get(panel);
    const host = panel.ownerDocument;
    let frame, doc, tree, button, chartChanges, themeChanges;
    let bodyArea, nativeRail, priorTree = false, adjustingTree = false, open = false;
    let raf = 0;
    const sizes = new ResizeObserver(schedule);
    const containerChanges = new MutationObserver(bindFrame);
    const fallback = makeButton(host, "pine-mobile-button");
    fallback.hidden = true;
    fallback.style.cssText = "position:fixed;z-index:1001;box-sizing:border-box;width:36px;height:38px;" +
      "border:0;border-radius:4px;padding:5px;cursor:pointer;";
    host.body.append(fallback);

    function makeButton(document, id) {
      const element = document.createElement("button");
      element.type = "button";
      element.id = id;
      element.dataset.name = "pine_editor";
      element.setAttribute("aria-label", "Pine 编辑器");
      element.setAttribute("aria-pressed", String(open));
      element.setAttribute("aria-keyshortcuts", "Alt+P");
      element.title = "Pine 编辑器 (Alt+P)";
      element.innerHTML = icon;
      element.addEventListener("click", onToggle);
      return element;
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; layout(); });
    }

    function onKey(event) {
      if (!event.altKey || event.shiftKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      if (event.code !== "KeyP" && event.key?.toLowerCase() !== "p") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) onToggle();
    }

    function onNativeSelection(event) {
      const other = event.target.closest?.(railSelector + " button");
      if (!open || adjustingTree || !other || other === button) return;
      // Let the user's native click, including a click on the tree, choose the next page.
      priorTree = false;
      onClose();
    }

    function toggleTree() {
      if (!tree?.isConnected) return;
      adjustingTree = true;
      try { tree.click(); } finally { adjustingTree = false; }
    }

    function setOpen(value) {
      value = Boolean(value);
      if (open === value) return;
      open = value;
      if (open) {
        priorTree = tree?.getAttribute("aria-pressed") === "true";
        if (priorTree) toggleTree();
      } else {
        if (priorTree && tree?.getAttribute("aria-pressed") === "false") toggleTree();
        priorTree = false;
      }
      button?.setAttribute("aria-pressed", String(open));
      fallback.setAttribute("aria-pressed", String(open));
      layout();
      schedule();
    }

    function layout() {
      const f = (frame || container).getBoundingClientRect();
      const chart = bodyArea?.getBoundingClientRect();
      const rail = nativeRail?.getBoundingClientRect();
      const nativeVisible = Boolean(button?.isConnected && rail?.width && button.getBoundingClientRect().height);
      const dark = doc?.documentElement?.getAttribute("data-theme") === "dark" ||
        doc?.documentElement?.classList.contains("theme-dark");
      panel.dataset.theme = dark ? "dark" : "light";
      fallback.hidden = nativeVisible || !f.width || !f.height;
      fallback.style.backgroundColor = open ? (dark ? "#393d46" : "#e1e5eb") : (dark ? "#191b20" : "#fff");
      fallback.style.color = dark ? "#dbdbdb" : "#24272e";
      const top = Math.max(0, f.top + (chart?.height ? chart.top : 40));
      const bottom = Math.min(window.innerHeight, chart?.height ? f.top + chart.bottom : f.bottom);
      const right = Math.min(window.innerWidth, nativeVisible ? f.left + rail.left : f.right);
      const narrow = f.width < 650;
      // Leave the header and date bar accessible. On phones the button occupies the upper right.
      const panelTop = top + (nativeVisible ? 0 : 39);
      fallback.style.top = Math.round(top) + "px";
      fallback.style.left = Math.max(0, Math.round(right - 38)) + "px";
      if (!open) return;
      const chartLeft = Math.max(0, f.left + (chart?.height ? chart.left : 0));
      const chartRight = nativeVisible && chart?.width ? Math.min(f.left + chart.right + 4, right) : right;
      const space = Math.max(0, chartRight - chartLeft);
      const preferred = parseFloat(getComputedStyle(panel).getPropertyValue("--pine-preferred-width")) || 460;
      const width = Math.min(narrow ? space : Math.max(0, space - 180), narrow ? space : preferred);
      Object.assign(panel.style, {
        position: "fixed", top: Math.round(panelTop) + "px", left: Math.round(chartRight - width) + "px",
        right: "auto", bottom: "auto", width: Math.round(width) + "px",
        height: Math.max(0, Math.round(bottom - panelTop)) + "px",
      });
    }

    function refreshMount() {
      const nextTree = doc?.querySelector(treeSelector);
      if (nextTree && (!button?.isConnected || tree !== nextTree || button.previousElementSibling !== nextTree)) {
        button?.remove();
        tree = nextTree;
        button = makeButton(doc, "pine-rail-button");
        button.style.cssText = "display:grid;place-items:center;flex:none;width:44px;height:44px;" +
          "position:relative;border:0;border-radius:4px;background:transparent;cursor:pointer;padding:0;" +
          "color:var(--color-toolbar-button-text,currentColor);";
        tree.after(button);
        if (!doc.getElementById("pine-rail-style")) {
          const style = doc.createElement("style");
          style.id = "pine-rail-style";
          style.textContent = '#pine-rail-button:hover {background:var(--color-toolbar-button-background-hover,#6663)!important}' +
            '#pine-rail-button[aria-pressed="true"] {background:var(--color-toolbar-button-background-active,#7774)!important;' +
            'color:var(--color-toolbar-button-text-active,currentColor)!important}' +
            '#pine-rail-button:focus-visible {outline:2px solid #5d8cff;outline-offset:-3px}';
          doc.head.append(style);
        }
      }
      const nextArea = doc?.querySelector(".layout__area--center");
      const nextRail = nextTree?.closest(railSelector);
      if (bodyArea !== nextArea || nativeRail !== nextRail) {
        if (bodyArea) sizes.unobserve(bodyArea);
        if (nativeRail) sizes.unobserve(nativeRail);
        bodyArea = nextArea;
        nativeRail = nextRail;
        if (bodyArea) sizes.observe(bodyArea);
        if (nativeRail) sizes.observe(nativeRail);
      }
      schedule();
    }

    function bindDocument() {
      let next;
      try { next = frame?.contentDocument; } catch { next = null; }
      if (next === doc) return;
      chartChanges?.disconnect();
      themeChanges?.disconnect();
      doc?.removeEventListener("keydown", onKey, true);
      doc?.removeEventListener("click", onNativeSelection, true);
      button?.remove();
      button = tree = null;
      doc = next;
      if (doc?.documentElement) {
        doc.addEventListener("keydown", onKey, true);
        doc.addEventListener("click", onNativeSelection, true);
        chartChanges = new MutationObserver(() => {
          if (!button?.isConnected || !tree?.isConnected || button.previousElementSibling !== tree || !bodyArea?.isConnected)
            refreshMount();
        });
        chartChanges.observe(doc.documentElement, { childList: true, subtree: true });
        themeChanges = new MutationObserver(schedule);
        themeChanges.observe(doc.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
      }
      refreshMount();
    }

    function bindFrame() {
      const next = container.querySelector("iframe");
      if (frame !== next) {
        frame?.removeEventListener("load", bindDocument);
        frame = next;
        frame?.addEventListener("load", bindDocument);
      }
      bindDocument();
    }

    function focusButton() {
      (fallback.hidden ? button : fallback)?.focus({ preventScroll: true });
    }

    function destroy() {
      setOpen(false);
      sizes.disconnect();
      containerChanges.disconnect();
      chartChanges?.disconnect();
      themeChanges?.disconnect();
      frame?.removeEventListener("load", bindDocument);
      doc?.removeEventListener("keydown", onKey, true);
      doc?.removeEventListener("click", onNativeSelection, true);
      host.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
      fallback.remove();
      button?.remove();
      instances.delete(panel);
    }

    sizes.observe(container);
    containerChanges.observe(container, { childList: true, subtree: true });
    host.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", schedule);
    bindFrame();
    schedule();
    const api = { setOpen, layout, focusButton, destroy };
    instances.set(panel, api);
    return api;
  }
  window.PineRail = { attach };
})();

// Pine Script v5/v6 & PineJS Editor and Runtime Compiler for TradingView Charting Library v31
(function () {
  const STORAGE_KEY = "chart_workspace_pine_scripts_v1";

  const PRESETS = [
    {
      id: "preset_indicator",
      name: "指标模板",
      code: `//@version=5
indicator("我的指标", overlay=true)
plot(close)`,
    },
  ];

  // State
  let pineJSRef = null;
  let widgetRef = null;
  const legacyStudyIds = new Map(); // safe title-based IDs used by earlier saved layouts
  const appliedStudies = new WeakMap(); // chart widget -> script ID -> applied entity ID
  let savedScripts = [];
  let currentScriptId = PRESETS[0].id;
  const CURRENT_SCRIPT_KEY = STORAGE_KEY + "_current";

  function extractScriptTitle(code, fallback) {
    const indicatorMatch = String(code || "").match(/(?:indicator|study|strategy)\s*\([^)\n]*?(?:title\s*=\s*)?["']([^"']+)["']/);
    if (indicatorMatch) return indicatorMatch[1];
    const pineJsTitle = String(code || "").match(/\btitle\s*:\s*["']([^"']+)["']/);
    if (pineJsTitle) return pineJsTitle[1];
    return fallback;
  }

  function mergePresetsWithCustom(list) {
    const src = Array.isArray(list) ? list : [];
    const presets = PRESETS.map((preset) => ({ ...preset }));
    const customOnly = [];
    for (const item of src) {
      if (!item || !item.id || typeof item.code !== "string") continue;
      const presetIndex = presets.findIndex((p) => p.id === item.id);
      if (presetIndex >= 0) {
        presets[presetIndex] = {
          ...presets[presetIndex],
          name: item.name || presets[presetIndex].name,
          code: item.code,
        };
        continue;
      }
      const existing = customOnly.find((c) => c.id === item.id);
      const entry = {
        id: item.id,
        name: item.name || extractScriptTitle(item.code, "自定义脚本"),
        code: item.code,
      };
      if (existing) Object.assign(existing, entry);
      else customOnly.push(entry);
    }
    return [...presets, ...customOnly];
  }

  let loadedLocalScripts = false;
  function loadSavedScriptsLocal() {
    if (loadedLocalScripts) return;
    loadedLocalScripts = true;
    let loaded = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) loaded = parsed;
      }
    } catch (e) {}
    savedScripts = mergePresetsWithCustom(loaded);
    for (const script of savedScripts) initialLocalScripts.set(script.id, {...script});
    try {
      const selected = localStorage.getItem(CURRENT_SCRIPT_KEY);
      if (selected && savedScripts.some((item) => item.id === selected)) currentScriptId = selected;
    } catch (e) {}
  }

  // Exact LineStudyPlotStyle enum values from Charting Library v31.1.0 (module 411118)
  function resolvePlotType(styleExpr) {
    if (!styleExpr) return 0; // Line = 0
    const s = String(styleExpr).trim().toLowerCase();
    if (s.includes("histogram")) return 1; // Histogram = 1
    if (s.includes("cross")) return 3; // Cross = 3
    if (s.includes("areabr") || s.includes("area_with_breaks")) return 8; // AreaWithBreaks = 8
    if (s.includes("area")) return 4; // Area = 4
    if (s.includes("columns")) return 5; // Columns = 5
    if (s.includes("circles") || s.includes("circle")) return 6; // Circles = 6
    if (s.includes("linebr") || s.includes("line_with_breaks")) return 7; // LineWithBreaks = 7
    if (s.includes("stepline_diamond")) return 10; // StepLineWithDiamonds = 10
    if (s.includes("steplinebr")) return 11; // StepLineWithBreaks = 11
    if (s.includes("stepline") || s.includes("step_line")) return 9; // StepLine = 9
    return 0;
  }

  // --- Compiler Mode B: Native PineJS object script ---
  function scriptStudyId(scriptId) {
    return "LocalPine_" + encodeURIComponent(scriptId) + "@tv-basicstudies-1";
  }

  function compilePineJSMode(source, scriptId) {
    let spec;
    try {
      const fn = new Function("return (" + source + "\n);");
      spec = fn();
    } catch (err) {
      throw new Error("PineJS 语法解析错误: " + err.message);
    }
    if (!spec || typeof spec !== "object" || typeof spec.main !== "function") {
      throw new Error("PineJS 脚本需返回包含 title 与 main(ctx, input, PineJS) 的对象");
    }

    const title = String(spec.title || spec.name || "Custom PineJS").trim();
    const shortTitle = String(spec.shortTitle || title).trim();
    const overlay = Boolean(spec.overlay);
    const precision = Number.isFinite(spec.precision) ? spec.precision : 2;
    const inputsMeta = [];
    const defaultInputs = {};

    for (let i = 0; i < (spec.inputs || []).length; i++) {
      const inp = spec.inputs[i];
      const id = inp.id || "in_" + i;
      inputsMeta.push({
        id,
        name: inp.name || id,
        type: inp.type || "integer",
        defval: inp.defval,
        min: inp.min ?? 1,
        max: inp.max ?? 1000,
      });
      defaultInputs[id] = inp.defval;
    }

    const plotsMeta = [];
    const stylesMeta = {};
    const defaultStyles = {};
    const plots = spec.plots || [{ title: "Plot", color: "#2962FF" }];
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      const pid = "plot_" + i;
      plotsMeta.push({ id: pid, type: "line" });
      stylesMeta[pid] = { title: p.title || "Plot " + (i + 1), histogramBase: 0, joinPoints: false };
      defaultStyles[pid] = {
        linestyle: 0,
        linewidth: p.linewidth || 2,
        plottype: resolvePlotType(p.style),
        trackPrice: false,
        transparency: p.transparency || 0,
        visible: true,
        // Charting Library v31 toggles plot visibility through this display bitmask.
        // `visible` alone only initializes the legacy control and leaves rendered plots unchanged.
        display: 15,
        color: p.color || "#2962FF",
      };
    }

    const bandsMeta = [];
    const defaultBands = [];
    for (let i = 0; i < (spec.hlines || []).length; i++) {
      const h = spec.hlines[i];
      const hid = "hline_" + i;
      bandsMeta.push({ id: hid, isHidden: false, name: h.title || "Level " + (i + 1) });
      defaultBands.push({
        color: h.color || "#787B86",
        linestyle: 2,
        linewidth: h.linewidth || 1,
        value: Number(h.value || 0),
        visible: true,
      });
    }

    const metainfo = {
      _metainfoVersion: 53,
      id: scriptId ? scriptStudyId(scriptId) : title + "@tv-basicstudies-1",
      name: title,
      description: title,
      shortDescription: shortTitle,
      is_price_study: overlay,
      is_custom_study: true,
      format: { type: "price", precision },
      plots: plotsMeta,
      styles: stylesMeta,
      inputs: inputsMeta,
      bands: bandsMeta,
      filledAreas: [],
      palettes: {},
      defaults: {
        styles: defaultStyles,
        inputs: defaultInputs,
        bands: defaultBands,
        filledAreasStyle: {},
      },
    };

    const userMain = spec.main;
    const userInit = spec.init;

    const indicator = {
      name: title,
      metainfo,
      constructor: function () {
        if (typeof userInit === "function") {
          this.init = function (ctx, inp) {
            this._context = ctx;
            this._input = inp;
            userInit.call(this, ctx, inp, pineJSRef);
          };
        }
        this.main = function (ctx, inp) {
          this._context = ctx;
          this._input = inp;
          try {
            return userMain.call(this, ctx, inp, pineJSRef);
          } catch (err) {
            if (pineJSRef && pineJSRef.Std && typeof pineJSRef.Std.error === "function") {
              pineJSRef.Std.error(String(err && err.message ? err.message : err).replace(/:/g, " "));
            }
            throw err;
          }
        };
      },
    };

    return {
      indicator,
      summary: {
        mode: "PineJS",
        title,
        shortTitle,
        overlay,
        inputsCount: inputsMeta.length,
        plotsCount: plotsMeta.length,
        hlinesCount: bandsMeta.length,
        fillsCount: 0,
      },
    };
  }

  // --- Compiler Mode A: Standard Pine Script v5 / v6 (delegated to PineEngine) ---
  function compilePineScript(source, scriptId) {
    if (window.PineEngine && typeof window.PineEngine.compilePineScript === "function") {
      return window.PineEngine.compilePineScript(source, scriptId, {
        scriptStudyId,
        getPineJS: () => pineJSRef || window.__PineJS,
        compilePineJSMode,
      });
    }
    throw new Error("PineEngine 未加载，请刷新页面重试");
  }

  // --- Dynamic Registration into Charting Library v31 ---
  let cachedJavaStudiesArray = null;

  async function ensureLibraryHooks() {
    const iframe = document.querySelector("iframe");
    const cw = iframe && iframe.contentWindow;
    if (!cw || !cw.JSServer || !cw.ChartApiInstance || !cw.tradingViewApi) return null;

    if (!pineJSRef) {
      pineJSRef = window.__PineJS;
    }

    const chartWidget = cw.tradingViewApi._chartWidgetCollection.activeChartWidget.value();
    const cache = cw.ChartApiInstance._studyMetaInfoCache;
    if (cache && (!cache._metainfoCache || cache._metainfoCache.length === 0)) {
      cache.studiesMetadata();
    }

    if (!cachedJavaStudiesArray && chartWidget && chartWidget.model()) {
      const origFind = cw.Array.prototype.find;
      cw.Array.prototype.find = function (pred, thisArg) {
        if (this.length > 50 && this[0] && this[0].id && this[0].packageId) {
          cachedJavaStudiesArray = this;
        }
        return origFind.call(this, pred, thisArg);
      };
      try {
        const inserter = chartWidget.model().model().createStudyInserter({ type: "java", studyId: "Moving Average@tv-basicstudies-1" }, []);
        await inserter.insert(() => Promise.reject("probe_only")).catch(() => {});
      } finally {
        cw.Array.prototype.find = origFind;
      }
    }

    return { cw, chartWidget, cache, javaStudiesArr: cachedJavaStudiesArray };
  }

  function appliedStudy(chartWidget, scriptId) {
    const id = scriptStudyId(scriptId);
    const legacyId = legacyStudyIds.get(scriptId);
    const studies = chartWidget.model().model().studiesWV().value().filter(study => {
      const meta = study.metaInfo?.();
      const fullId = meta?.fullId || meta?.id;
      return fullId === id || (legacyId && fullId === legacyId);
    });
    const trackedId = appliedStudies.get(chartWidget)?.get(scriptId);
    // A restored layout may have several independently configured copies.
    return studies.find(study => study.id() === trackedId) || (studies.length === 1 ? studies[0] : null);
  }

  async function registerAndApplyIndicator(compiled, scriptId) {
    const { indicator, summary } = compiled;
    indicator.metainfo.id = scriptStudyId(scriptId);

    const hooks = await ensureLibraryHooks();
    if (!hooks) {
      throw new Error("图表尚未初始化完成，请稍后重试");
    }
    const { cw, chartWidget, cache, javaStudiesArr } = hooks;
    const StudyMetaInfoCtor = cache._metainfoCache[0].constructor;

    const metaObj = new StudyMetaInfoCtor(indicator.metainfo);
    const previousStudy = appliedStudy(chartWidget, scriptId);
    const replacements = [];
    function install(list, item, matches) {
      if (!list || replacements.some(change => change.list === list)) return;
      const index = list.findIndex(matches);
      const previous = list[index];
      if (index >= 0) list[index] = item;
      else list.push(item);
      replacements.push({list, item, previous});
    }

    const matchesMeta = entry => entry.id === metaObj.id || (metaObj.fullId && entry.fullId === metaObj.fullId);
    const previousMeta = cache._metainfoCache.find(matchesMeta);
    let inserted;
    try {
      install(cw.JSServer.studyLibrary, indicator, entry => entry.metainfo?.id === indicator.metainfo.id);
      install(cache._metainfoCache, metaObj, matchesMeta);
      install(javaStudiesArr, metaObj, matchesMeta);
      metaObj.createDefaults();
      const inserter = chartWidget.model().createStudyInserter({type: "java", studyId: metaObj.id}, []);
      inserter.setForceOverlay(Boolean(summary.overlay));
      const inputs = {...indicator.metainfo.defaults?.inputs};
      inserted = await inserter.insert(() => Promise.resolve({inputs, parentSources: []}));
      if (!inserted?.id()) throw new Error("图表未能创建指标");
    } catch (error) {
      for (const {list, item, previous} of replacements) {
        const index = list.indexOf(item);
        if (index < 0) continue;
        if (previous === undefined) list.splice(index, 1);
        else list[index] = previous;
      }
      metaObj.removeDefaults?.();
      previousMeta?.createDefaults();
      throw error;
    }
    if (!appliedStudies.has(chartWidget)) appliedStudies.set(chartWidget, new Map());
    appliedStudies.get(chartWidget).set(scriptId, inserted.id());
    if (previousStudy) chartWidget.model().removeSource(previousStudy, true, true);
    return {entityId: inserted.id(), studyId: metaObj.id, summary};
  }

  async function removeCurrentIndicatorFromChart() {
    const current = savedScripts.find((item) => item.id === currentScriptId);
    if (!current) return false;
    const hooks = await ensureLibraryHooks();
    if (!hooks) return false;
    const { chartWidget } = hooks;
    const study = appliedStudy(chartWidget, current.id);
    if (!study) return false;
    chartWidget.model().removeSource(study, true, true);
    appliedStudies.get(chartWidget)?.delete(current.id);
    window.PineDrawingOverlay?.clearStudy(scriptStudyId(current.id));
    return true;
  }

  // --- Custom Indicators Getter passed to TradingView.widget ---
  async function getCustomIndicators(PineJS) {
    pineJSRef = PineJS;
    window.__PineJS = PineJS;
    loadSavedScriptsLocal();
    await syncScriptsFromServer();
    const list = [];
    const legacyAliases = new Map();
    const builtins = document.querySelector("iframe")?.contentWindow?.JSServer?.studyLibrary;
    legacyStudyIds.clear();
    for (const item of savedScripts) {
      try {
        const { indicator, summary } = compilePineScript(item.code, item.id);
        list.push(indicator);
        const legacyId = summary.title + "@tv-basicstudies-1";
        legacyAliases.set(legacyId, legacyAliases.has(legacyId) ? null : {indicator, scriptId: item.id});
      } catch (e) {
        console.warn("[PineEditor] 预编译脚本跳过:", item.name, e.message);
      }
    }
    // Earlier layouts reference title-based IDs. Only restore unambiguous ones.
    const reserved = new Set([...list, ...(builtins || [])].map(study => study.metainfo?.id));
    for (const [id, alias] of legacyAliases) {
      if (!builtins || !alias || reserved.has(id)) continue;
      const {indicator, scriptId} = alias;
      legacyStudyIds.set(scriptId, id);
      list.push({...indicator, metainfo: {...indicator.metainfo, id, is_hidden_study: true}});
    }
    return list;
  }

  // Pine editor controls live outside the chart iframe, beside its right toolbar.
  let editorDrawer, textareaEl, selectEl, consoleEl, editing, rail;
  let isDrawerOpen = false;
  const drafts = new Map();
  let statusVersion = 0;
  let positionEl;

  const initialLocalScripts = new Map();
  const serverRevisions = new Map();
  const pendingScripts = new Map();
  let writeVersion = 0;
  let writes = Promise.resolve();
  let initialSync;

  function syncScriptsFromServer() {
    if (!initialSync) initialSync = (async () => {
      try {
        const response = await fetch("/api/pine/scripts", {cache: "no-store"});
        if (!response.ok) return false;
        const data = await response.json();
        if (data.s !== "ok" || !Array.isArray(data.scripts) || !data.revisions) return false;
        for (const script of data.scripts) {
          if (!script || typeof script.id !== "string") continue;
          let base = data.revisions[script.id];
          if (pendingScripts.has(script.id) || drafts.has(script.id)) {
            const old = initialLocalScripts.get(script.id);
            if (!old || old.code !== script.code || old.name !== script.name) base = "";
          }
          serverRevisions.set(script.id, base);
        }
        initialLocalScripts.clear();
        if (!data.scripts.length) return true;
        const remote = new Map(mergePresetsWithCustom(data.scripts).map(s => [s.id, s]));
        for (const id of pendingScripts.keys()) {
          const local = savedScripts.find(s => s.id === id);
          if (local) remote.set(id, local);
          else remote.delete(id);
        }
        for (const id of drafts.keys()) {
          const local = savedScripts.find(s => s.id === id);
          if (local && !remote.has(id)) remote.set(id, local);
        }
        savedScripts = [...remote.values()];
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScripts)); } catch (_) {}
        if (!currentScript()) {
          currentScriptId = savedScripts[0].id;
          persistCurrentScriptSelection();
        }
        renderScriptSelect();
        showScript();
        return true;
      } catch (_) { return false; }
    })();
    const attempt = initialSync;
    return attempt.then(ok => {
      if (!ok && initialSync === attempt) initialSync = null;
      return ok;
    });
  }

  function saveScriptsPersistence(id, remove = false) {
    const version = ++writeVersion;
    const script = remove ? null : {...savedScripts.find(item => item.id === id)};
    pendingScripts.set(id, version);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScripts)); } catch (_) {}
    updateState();
    const save = writes.catch(() => {}).then(async () => {
      if (!await syncScriptsFromServer()) throw new Error("暂时无法读取服务器脚本，编辑内容已保留，请重试保存。");
      if (pendingScripts.get(id) !== version) return;
      async function write(baseRevision) {
        const response = await fetch("/api/pine/scripts", {
          method: "POST", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({id, script, baseRevision})
        });
        const result = await response.json();
        if (response.status === 409 && result.s === "conflict") return result;
        if (!response.ok || result.s !== "ok") throw new Error("服务器保存失败，请重试保存。");
        return result;
      }
      let result = await write(serverRevisions.get(id) ?? null);
      if (result.s === "conflict") {
        const name = script?.name || savedScripts.find(item => item.id === id)?.name || id;
        const action = remove ? "删除服务器上的版本" : "用本页的内容替换服务器版本";
        if (!window.confirm("「" + name + "」已在另一页更改。确定要" + action + "？")) {
          throw new Error("服务器版本已保留，本页操作尚未保存。");
        }
        result = await write(result.revision);
        if (result.s === "conflict") throw new Error("脚本再次发生更改，请重新保存。");
      }
      serverRevisions.set(id, result.revision);
      if (pendingScripts.get(id) === version) pendingScripts.delete(id);
      updateState();
    });
    writes = save;
    return save;
  }

  function startJob() {
    return {id: currentScriptId, version: ++statusVersion};
  }

  function finishJob(job, message, error = false) {
    if (job.id === currentScriptId && job.version === statusVersion) logConsole(message, error);
  }

  function newId() {
    return "custom_" + (window.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
  }

  function renderScriptSelect() {
    if (!selectEl) return;
    selectEl.replaceChildren(...savedScripts.map(script => {
      const option = document.createElement("option");
      option.value = script.id;
      option.textContent = script.name;
      return option;
    }));
    selectEl.value = currentScriptId;
  }

  function persistCurrentScriptSelection() {
    try { localStorage.setItem(CURRENT_SCRIPT_KEY, currentScriptId); } catch (_) {}
  }

  function currentScript() {
    return savedScripts.find(script => script.id === currentScriptId);
  }

  function updateState() {
    if (!editorDrawer) return;
    const unsaved = drafts.has(currentScriptId) || pendingScripts.has(currentScriptId);
    document.getElementById("pine-unsaved").hidden = !unsaved;
    const preset = PRESETS.some(p => p.id === currentScriptId);
    document.getElementById("pine-delete-btn").disabled = preset;
    document.getElementById("pine-reset-btn").disabled = !preset;
  }

  function showScript() {
    if (!textareaEl) return;
    const code = drafts.get(currentScriptId) ?? currentScript()?.code ?? "";
    editing.setScript(currentScriptId, code);
    updateState();
  }

  function trackDraft(value) {
    if (!currentScript()) return;
    if (currentScript().code === value) drafts.delete(currentScriptId);
    else drafts.set(currentScriptId, value);
    updateState();
  }

  function setEditorCode(value) {
    mountEditorUI();
    if (!editing) return;
    editing.setScript(currentScriptId, String(value ?? ""));
    trackDraft(editing.getValue());
  }

  function logConsole(message, error = false) {
    if (!consoleEl) return;
    consoleEl.dataset.error = String(error);
    consoleEl.textContent = message;
  }

  function setDrawerOpen(open, restoreFocus = false) {
    if (!editorDrawer) return;
    isDrawerOpen = !!open;
    editorDrawer.hidden = !isDrawerOpen;
    rail?.setOpen(isDrawerOpen);
    if (isDrawerOpen) {
      editing.refresh();
      editing.focus();
    } else if (restoreFocus) {
      rail?.focusButton();
    }
  }

  async function runCurrentScript() {
    if (!textareaEl) return;
    const id = currentScriptId;
    const code = editing.getValue();
    const t0 = performance.now();
    const run = document.getElementById("pine-run-btn");
    if (run.disabled) return;
    const job = startJob();
    run.disabled = true;
    logConsole("正在编译并添加到图表…");
    try {
      const compiled = compilePineScript(code, id);
      const {summary} = compiled;
      const cur = savedScripts.find(script => script.id === id);
      if (!cur) return;
      const preset = PRESETS.find(script => script.id === id);
      const presetTitle = preset && extractScriptTitle(preset.code, "");
      let target = cur;
      if (presetTitle && summary.title !== presetTitle) {
        target = savedScripts.find(script => script.name === summary.title && !PRESETS.some(p => p.id === script.id));
        if (!target) {
          target = {id: newId(), name: summary.title, code};
        }
      }
      await registerAndApplyIndicator(compiled, target.id);
      if (!savedScripts.some(script => script.id === target.id)) savedScripts.push(target);
      target.code = code;
      if (target.id.startsWith("custom_") && summary.title) target.name = summary.title;
      if (drafts.get(id) === code) drafts.delete(id);
      const showTarget = currentScriptId === id && editing.getValue() === code;
      if (showTarget) {
        currentScriptId = target.id;
        job.id = target.id;
        persistCurrentScriptSelection();
        renderScriptSelect();
        showScript();
      }
      // Persist script definition first so restored layouts always find this custom study ID,
      // then await chart layout persistence to guarantee the applied study survives reload.
      await saveScriptsPersistence(target.id);
      const layoutResult = window.tvChartPersistence ? await window.tvChartPersistence.save() : { ok: true };
      if (layoutResult && !layoutResult.ok) {
        const msg = layoutResult.conflict
          ? `已添加「${summary.title}」，但布局与另一页面冲突，请点击左下角「保存本页布局」完成持久化`
          : `已添加「${summary.title}」，但图表布局尚未保存到服务器，请点击左下角「重试」`;
        finishJob(job, msg, true);
      } else {
        finishJob(job, `已添加并保存「${summary.title}」 · ${Math.round(performance.now() - t0)} ms`);
      }
    } catch (err) {
      finishJob(job, err.message || String(err), true);
    } finally {
      run.disabled = false;
    }
  }

  function mountEditorUI() {
    if (editorDrawer) return;
    const container = document.getElementById("tv_chart_container") || document.getElementById("chart-container");
    if (!container) return;
    loadSavedScriptsLocal();
    editorDrawer = document.createElement("aside");
    editorDrawer.id = "tv-pine-editor-dock";
    editorDrawer.setAttribute("aria-label", "本地 Pine 编辑器");
    editorDrawer.hidden = true;
    editorDrawer.innerHTML = `
      <div class="pine-panel-heading">
        <h2>Pine 编辑器</h2>
        <button type="button" id="pine-toggle-btn" title="关闭编辑器 (Alt+P)" aria-label="关闭编辑器">×</button>
      </div>
      <div class="pine-file-row">
        <select id="pine-script-select" aria-label="选择脚本"></select>
        <button id="pine-new-btn" type="button">新建</button>
        <button id="pine-save-btn" type="button" title="保存脚本 (Ctrl/Cmd+S)">保存</button>
      </div>
      <div class="pine-action-row">
        <button id="pine-run-btn" type="button" title="添加到图表 (Ctrl/Cmd+Enter)">添加到图表</button>
        <button id="pine-find-btn" type="button" title="查找 (Ctrl/Cmd+F)">查找</button>
        <details id="pine-script-menu"><summary aria-label="更多脚本操作">更多</summary>
          <div><button id="pine-import-btn" type="button">导入 .pine 文件</button>
               <button id="pine-replace-btn" type="button">查找并替换</button>
               <button id="pine-remove-btn" type="button">从图表移除指标</button>
               <button id="pine-reset-btn" type="button">恢复内置模板</button>
               <button id="pine-delete-btn" type="button">删除自定义脚本</button></div>
        </details>
        <input id="pine-import-file" type="file" accept=".pine,.txt,.js" hidden>
        <span id="pine-unsaved" hidden>未保存</span>
      </div>
      <div class="pine-code-area">
        <div class="pine-gutter" id="pine-gutter" aria-hidden="true"></div>
        <textarea class="pine-textarea" id="pine-textarea" aria-label="脚本代码" spellcheck="false" autocorrect="off" autocapitalize="off" wrap="off"></textarea>
      </div>
      <div class="pine-footer">
        <output id="pine-console" role="status" aria-live="polite"></output>
        <span id="pine-cursor-position" aria-label="光标位置"></span>
      </div>
      <div class="pine-width-handle" title="拖动调整编辑器宽度"></div>`;
    document.body.appendChild(editorDrawer);
    const byId = id => document.getElementById(id);
    textareaEl = byId("pine-textarea");
    selectEl = byId("pine-script-select");
    consoleEl = byId("pine-console");
    positionEl = byId("pine-cursor-position");
    editing = window.PineEditing.attach(textareaEl, byId("pine-gutter"), {
      onChange: trackDraft, onRun: runCurrentScript, onSave: () => byId("pine-save-btn").click(),
      onPosition: (line, column) => { positionEl.textContent = "行 " + line + "，列 " + column; }
    });
    currentScriptId = currentScript()?.id || savedScripts[0]?.id;
    renderScriptSelect();
    showScript();
    rail = window.PineRail.attach({container, panel: editorDrawer,
      onToggle: () => setDrawerOpen(!isDrawerOpen), onClose: () => setDrawerOpen(false)});
    const updateTheme = () => editing.setTheme(editorDrawer.dataset.theme || "dark");
    new MutationObserver(updateTheme).observe(editorDrawer, {attributes: true, attributeFilter: ["data-theme"]});
    updateTheme();
    byId("pine-toggle-btn").addEventListener("click", () => setDrawerOpen(false, true));
    selectEl.addEventListener("change", () => {
      ++statusVersion;
      currentScriptId = selectEl.value;
      persistCurrentScriptSelection();
      showScript();
      logConsole("");
    });
    byId("pine-save-btn").addEventListener("click", async () => {
      const script = currentScript();
      if (!script) return;
      const job = startJob();
      script.code = editing.getValue();
      if (script.id.startsWith("custom_")) script.name = extractScriptTitle(script.code, script.name);
      drafts.delete(script.id);
      renderScriptSelect();
      updateState();
      logConsole("正在保存…");
      try {
        await saveScriptsPersistence(script.id);
        finishJob(job, "已保存「" + script.name + "」");
      } catch (err) { finishJob(job, err.message, true); }
    });
    byId("pine-find-btn").addEventListener("click", () => editing.find(false));
    byId("pine-replace-btn").addEventListener("click", () => editing.find(true));
    byId("pine-import-btn").addEventListener("click", () => {
      const inp = byId("pine-import-file");
      if (inp) { inp.value = ""; inp.click(); }
    });
    byId("pine-import-file").addEventListener("change", async e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const job = startJob();
      if (file.size > 2 * 1024 * 1024) {
        finishJob(job, "脚本文件过大（上限 2 MB）", true);
        return;
      }
      try {
        const code = await file.text();
        const baseName = file.name.replace(/\.(pine|txt|js)$/i, "");
        const name = extractScriptTitle(code, baseName || ("导入脚本 #" + (savedScripts.length + 1)));
        const id = newId();
        savedScripts.push({id, name, code});
        currentScriptId = id;
        persistCurrentScriptSelection();
        renderScriptSelect();
        showScript();
        editing.focus();
        await saveScriptsPersistence(id);
        finishJob(job, "已导入「" + name + "」");
      } catch (err) { finishJob(job, err.message || String(err), true); }
    });
    byId("pine-run-btn").addEventListener("click", runCurrentScript);
    byId("pine-remove-btn").addEventListener("click", async () => {
      const job = startJob();
      try {
        const removed = await removeCurrentIndicatorFromChart();
        if (!removed) { finishJob(job, "当前图表没有这个指标"); return; }
        const layoutResult = window.tvChartPersistence ? await window.tvChartPersistence.save() : { ok: true };
        if (layoutResult && !layoutResult.ok) {
          finishJob(job, layoutResult.conflict ? "已移除指标，但布局存在冲突，请确认左下角提示" : "已移除指标，但布局尚未保存到服务器", true);
        } else {
          finishJob(job, "已从图表移除指标并保存布局");
        }
      } catch (err) { finishJob(job, err.message, true); }
    });
    byId("pine-new-btn").addEventListener("click", async () => {
      const name = "自定义脚本 #" + (savedScripts.length + 1);
      const id = newId();
      const code = `//@version=5\nindicator("${name}", overlay=true)\n\nlen = input.int(20, title="均线周期", minval=1)\nma = ta.ema(close, len)\nplot(ma, title="EMA", color=color.aqua, linewidth=2)`;
      savedScripts.push({id, name, code});
      currentScriptId = id;
      const job = startJob();
      persistCurrentScriptSelection();
      renderScriptSelect();
      showScript();
      editing.focus();
      try { await saveScriptsPersistence(id); finishJob(job, "已新建「" + name + "」"); }
      catch (err) { finishJob(job, err.message, true); }
    });
    byId("pine-reset-btn").addEventListener("click", async () => {
      const preset = PRESETS.find(p => p.id === currentScriptId);
      if (!preset || !window.confirm("将当前脚本恢复为内置模板？")) return;
      const job = startJob();
      currentScript().code = preset.code;
      drafts.delete(currentScriptId);
      showScript();
      try { await saveScriptsPersistence(preset.id); finishJob(job, "已恢复内置模板"); }
      catch (err) { finishJob(job, err.message, true); }
    });
    byId("pine-delete-btn").addEventListener("click", async () => {
      const cur = currentScript();
      if (!cur || PRESETS.some(p => p.id === cur.id) || !window.confirm("删除「" + cur.name + "」？")) return;
      const job = startJob();
      try {
        await saveScriptsPersistence(cur.id, true);
        await removeCurrentIndicatorFromChart();
        savedScripts = savedScripts.filter(script => script.id !== cur.id);
        drafts.delete(cur.id);
        if (currentScriptId === cur.id) { currentScriptId = savedScripts[0].id; job.id = currentScriptId; }
        persistCurrentScriptSelection();
        renderScriptSelect();
        showScript();
        editing.removeScript(cur.id);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScripts)); } catch (_) {}
        const layoutResult = window.tvChartPersistence ? await window.tvChartPersistence.save() : { ok: true };
        if (layoutResult && !layoutResult.ok) {
          finishJob(job, "已删除「" + cur.name + "」，但图表布局尚未保存到服务器", true);
        } else {
          finishJob(job, "已删除「" + cur.name + "」");
        }
      } catch (err) { finishJob(job, err.message, true); }
    });
    byId("pine-script-menu").addEventListener("click", e => {
      if (e.target.tagName === "BUTTON") byId("pine-script-menu").open = false;
    });
    editorDrawer.addEventListener("keydown", e => {
      if (e.isComposing || e.defaultPrevented || e.keyCode === 229) return;
      if (e.target.closest(".pine-code-area") && (e.key !== "Escape" ||
          e.target.closest(".monaco-editor,.find-widget,.suggest-widget,.context-view"))) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (byId("pine-script-menu").open) byId("pine-script-menu").open = false;
        else setDrawerOpen(false, true);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "Enter" || e.key.toLowerCase() === "s")) {
        e.preventDefault();
        byId(e.key === "Enter" ? "pine-run-btn" : "pine-save-btn").click();
      }
    });
    const handle = editorDrawer.querySelector(".pine-width-handle");
    let originX, originWidth;
    handle.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      originX = e.clientX;
      originWidth = editorDrawer.getBoundingClientRect().width;
      handle.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    handle.addEventListener("pointermove", e => {
      if (!handle.hasPointerCapture(e.pointerId)) return;
      const width = Math.max(300, Math.min(window.innerWidth - 64, originWidth + originX - e.clientX));
      editorDrawer.style.setProperty("--pine-preferred-width", width + "px");
      rail.layout();
    });
    syncScriptsFromServer();
  }

  window.tvPineEditor = {
    getCustomIndicators,
    compilePineScript,
    runCurrentScript,
    removeCurrentIndicatorFromChart,
    open() {
      setDrawerOpen(true);
    },
    close() {
      setDrawerOpen(false);
    },
    toggle() {
      setDrawerOpen(!isDrawerOpen);
    },
    setCode: setEditorCode,
    getCode() {
      return editing?.getValue() ?? currentScript()?.code ?? "";
    },
    presets: PRESETS,
    attachWidget(widget) {
      widgetRef = widget;
      mountEditorUI();
    },
  };

  if (document.readyState === "interactive" || document.readyState === "complete") {
    mountEditorUI();
  } else {
    document.addEventListener("DOMContentLoaded", mountEditorUI);
  }
})();
