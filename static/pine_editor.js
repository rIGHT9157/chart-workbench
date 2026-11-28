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

  // Dark-theme friendly color palette (color.black auto-adapts to light gray-white on dark background)
  const COLOR_MAP = {
    red: "#F23645",
    green: "#089981",
    blue: "#2962FF",
    orange: "#FF9800",
    purple: "#AB47BC",
    teal: "#00897B",
    yellow: "#FFEB3B",
    white: "#FFFFFF",
    black: "#D1D4DC",
    gray: "#787B86",
    silver: "#B2B5BE",
    aqua: "#00BCD4",
    lime: "#00E676",
    fuchsia: "#E040FB",
    maroon: "#EC407A",
    navy: "#5C6BC0",
    olive: "#9CCC65",
  };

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
    const indicatorMatch = String(code || "").match(/(?:indicator|study)\s*\(\s*["']([^"']+)["']/);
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

  // --- Helper: Split arguments respecting nested parentheses/brackets/quotes ---
  function splitTopLevelArgs(argStr) {
    const res = [];
    let cur = "";
    let depth = 0;
    let inStr = null;
    for (let i = 0; i < argStr.length; i++) {
      const ch = argStr[i];
      if (inStr) {
        cur += ch;
        if (ch === inStr && argStr[i - 1] !== "\\") inStr = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inStr = ch;
        cur += ch;
        continue;
      }
      if (ch === "(" || ch === "[" || ch === "{") {
        depth++;
        cur += ch;
        continue;
      }
      if (ch === ")" || ch === "]" || ch === "}") {
        depth--;
        cur += ch;
        continue;
      }
      if (ch === "," && depth === 0) {
        res.push(cur.trim());
        cur = "";
        continue;
      }
      cur += ch;
    }
    if (cur.trim().length > 0) res.push(cur.trim());
    return res;
  }

  function parseCallArgs(argStr) {
    const parts = splitTopLevelArgs(argStr);
    const positional = [];
    const named = {};
    for (const p of parts) {
      const m = p.match(/^([a-zA-Z_]\w*)\s*=\s*([\s\S]+)$/);
      if (m) {
        named[m[1]] = m[2].trim();
      } else {
        positional.push(p);
      }
    }
    return { positional, named };
  }

  function unquote(s) {
    if (!s) return "";
    const t = s.trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1);
    }
    return t;
  }

  function resolveColorExpr(expr) {
    if (!expr) return "#2962FF";
    const t = expr.trim();
    if (t.startsWith('"') || t.startsWith("'")) return unquote(t);
    if (t.startsWith("#")) return t;
    const newMatch = t.match(/^color\.new\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (newMatch) {
      return resolveColorExpr(newMatch[1]);
    }
    const colorProp = t.match(/^color\.([a-zA-Z]+)$/);
    if (colorProp) {
      const cname = colorProp[1].toLowerCase();
      return COLOR_MAP[cname] || "#2962FF";
    }
    return "#2962FF";
  }

  function resolveTransparencyExpr(expr) {
    if (!expr) return 0;
    const t = expr.trim();
    const newMatch = t.match(/^color\.new\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/);
    if (newMatch) {
      const tr = parseFloat(newMatch[2]);
      return Number.isFinite(tr) ? Math.min(Math.max(tr, 0), 100) : 0;
    }
    return 0;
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

  function resolveHlineStyle(styleExpr) {
    if (!styleExpr) return 2; // Dashed
    const s = styleExpr.trim().toLowerCase();
    if (s.includes("solid")) return 0;
    if (s.includes("dotted")) return 1;
    return 2; // Dashed
  }

  // --- Runtime TA & Math helper factory bound to (ctx, PineJS) ---
  function createPineRuntime(ctx, inputFn, PineJS) {
    const Std = PineJS.Std;

    function asSeries(val) {
      if (val && typeof val === "object" && typeof val.get === "function") {
        return val;
      }
      if (typeof val === "boolean") {
        return ctx.new_var(val ? 1 : 0);
      }
      return ctx.new_var(Number(val));
    }

    function asNum(val) {
      if (val && typeof val === "object" && typeof val.get === "function") {
        return val.get(0);
      }
      if (typeof val === "boolean") {
        return val ? 1 : 0;
      }
      return Number(val);
    }

    function hist(target, offset) {
      const n = Math.max(0, Math.round(asNum(offset)));
      if (target && typeof target === "object" && typeof target.get === "function") {
        return target.get(n);
      }
      const s = ctx.new_var(Number(target));
      return s.get(n);
    }

    const ta = {
      sma(src, len) {
        return Std.sma(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      ema(src, len) {
        return Std.ema(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      rma(src, len) {
        return Std.rma(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      wma(src, len) {
        return Std.wma(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      vwma(src, len) {
        return Std.vwma(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      swma(src) {
        return Std.swma(asSeries(src), ctx);
      },
      rsi(src, len) {
        const l = Math.max(1, Math.round(asNum(len)));
        const s = asSeries(src);
        const ch = Std.change(s);
        const up = ctx.new_var(Std.max(ch, 0));
        const dn = ctx.new_var(-Std.min(ch, 0));
        const rUp = Std.rma(up, l, ctx);
        const rDn = Std.rma(dn, l, ctx);
        return Std.eq(rDn, 0) ? 100 : Std.eq(rUp, 0) ? 0 : 100 - 100 / (1 + rUp / rDn);
      },
      atr(len) {
        return Std.atr(Math.max(1, Math.round(asNum(len))), ctx);
      },
      tr(handleNaN) {
        return Std.tr(handleNaN ? 1 : 0, ctx);
      },
      stdev(src, len) {
        return Std.stdev(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      dev(src, len) {
        return Std.dev(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      highest(src, len) {
        if (len === undefined) {
          return Std.highest(ctx.new_var(Std.high(ctx)), Math.max(1, Math.round(asNum(src))), ctx);
        }
        return Std.highest(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      lowest(src, len) {
        if (len === undefined) {
          return Std.lowest(ctx.new_var(Std.low(ctx)), Math.max(1, Math.round(asNum(src))), ctx);
        }
        return Std.lowest(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      change(src, len) {
        const s = asSeries(src);
        if (len === undefined) return Std.change(s);
        const l = Math.max(1, Math.round(asNum(len)));
        return s.get(0) - s.get(l);
      },
      mom(src, len) {
        const s = asSeries(src);
        const l = Math.max(1, Math.round(asNum(len)));
        return s.get(0) - s.get(l);
      },
      roc(src, len) {
        return Std.roc(asSeries(src), Math.max(1, Math.round(asNum(len))));
      },
      cci(src, len) {
        return Std.cci(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      stoch(src, h, l, len) {
        return Std.stoch(asSeries(src), asSeries(h), asSeries(l), Math.max(1, Math.round(asNum(len))), ctx);
      },
      cum(src) {
        return Std.cum(asNum(src), ctx);
      },
      sum(src, len) {
        return Std.sum(asSeries(src), Math.max(1, Math.round(asNum(len))), ctx);
      },
      linreg(src, len, offset) {
        return Std.linreg(asSeries(src), Math.max(1, Math.round(asNum(len))), Math.round(asNum(offset || 0)));
      },
      sar(start, inc, max) {
        return Std.sar(asNum(start), asNum(inc), asNum(max), ctx);
      },
      crossover(a, b) {
        const sa = asSeries(a);
        const sb = asSeries(b);
        return sa.get(0) > sb.get(0) && sa.get(1) <= sb.get(1);
      },
      crossunder(a, b) {
        const sa = asSeries(a);
        const sb = asSeries(b);
        return sa.get(0) < sb.get(0) && sa.get(1) >= sb.get(1);
      },
      cross(a, b) {
        return Std.cross(asNum(a), asNum(b), ctx);
      },
      rising(src, len) {
        return Boolean(Std.rising(asSeries(src), Math.max(1, Math.round(asNum(len)))));
      },
      falling(src, len) {
        return Boolean(Std.falling(asSeries(src), Math.max(1, Math.round(asNum(len)))));
      },
      macd(src, fastLen, slowLen, sigLen) {
        const s1 = asSeries(src);
        const s2 = asSeries(asNum(src));
        const fast = Std.ema(s1, Math.max(1, Math.round(asNum(fastLen))), ctx);
        const slow = Std.ema(s2, Math.max(1, Math.round(asNum(slowLen))), ctx);
        const macdLine = fast - slow;
        const macdSeries = ctx.new_var(macdLine);
        const signalLine = Std.ema(macdSeries, Math.max(1, Math.round(asNum(sigLen))), ctx);
        const histLine = macdLine - signalLine;
        return [macdLine, signalLine, histLine];
      },
      bb(src, len, mult) {
        const l = Math.max(1, Math.round(asNum(len)));
        const m = asNum(mult);
        const s1 = asSeries(src);
        const s2 = asSeries(asNum(src));
        const basis = Std.sma(s1, l, ctx);
        const dev = m * Std.stdev(s2, l, ctx);
        return [basis, basis + dev, basis - dev];
      },
    };

    const math = {
      abs: (x) => Math.abs(asNum(x)),
      max: (...args) => Math.max(...args.map(asNum)),
      min: (...args) => Math.min(...args.map(asNum)),
      sqrt: (x) => Math.sqrt(asNum(x)),
      log: (x) => Math.log(asNum(x)),
      log10: (x) => Math.log10(asNum(x)),
      exp: (x) => Math.exp(asNum(x)),
      pow: (a, b) => Math.pow(asNum(a), asNum(b)),
      round: (x) => Math.round(asNum(x)),
      floor: (x) => Math.floor(asNum(x)),
      ceil: (x) => Math.ceil(asNum(x)),
      sign: (x) => Math.sign(asNum(x)),
      avg: (...args) => args.reduce((acc, v) => acc + asNum(v), 0) / (args.length || 1),
    };

    function nz(val, replacement) {
      const v = asNum(val);
      return Std.na(v) ? (replacement !== undefined ? asNum(replacement) : 0) : v;
    }

    function naFn(val) {
      if (val === undefined) return NaN;
      return Boolean(Std.na(asNum(val)));
    }

    function fixnan(val) {
      return Std.fixnan(asNum(val), ctx);
    }

    function iff(cond, thenVal, elseVal) {
      return cond ? asNum(thenVal) : asNum(elseVal);
    }

    return { asSeries, asNum, hist, ta, math, nz, naFn, fixnan, iff };
  }

  // Dry-run mock environment to catch ReferenceError / TypeError at compile time
  function createDryRunEnv() {
    const unavailable = () => NaN;
    const mockSeries = { get: unavailable, set: () => {} };
    const mockCtx = {
      new_var: () => mockSeries,
      setMinimumAdditionalDepth: () => {},
      symbol: {
        time: NaN,
        bartime: unavailable,
        open: NaN,
        high: NaN,
        low: NaN,
        close: NaN,
        volume: NaN,
        index: 0,
        minTick: NaN,
        ticker: "NO_DATA",
        tickerid: "NO_DATA",
        info: {timezone: "Etc/UTC"},
        timezone: "Etc/UTC",
        currencyCode: "",
        period: "1D",
        resolution: "1D",
        isLastBar: true,
        isFirstBar: false,
        isBarClosed: false,
        isNewBar: false,
      },
    };
    const mockStd = new Proxy(
      {
        open: unavailable,
        high: unavailable,
        low: unavailable,
        close: unavailable,
        volume: unavailable,
        hl2: unavailable,
        hlc3: unavailable,
        ohlc4: unavailable,
        time: unavailable,
        na: (v) => Number.isNaN(v),
        eq: (a, b) => a === b,
        max: (a, b) => Math.max(a, b),
        min: (a, b) => Math.min(a, b),
        isdwm: () => true,
        isintraday: () => false,
        isdaily: () => true,
        isweekly: () => false,
        ismonthly: () => false,
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          return unavailable;
        },
      }
    );
    return { mockCtx, mockPineJS: { Std: mockStd } };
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
    for (let i = 0; i < (spec.plots || [{ title: "Plot", color: "#2962FF" }]).length; i++) {
      const p = spec.plots[i];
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

  // --- Compiler Mode A: Standard Pine Script v5 / v6 ---
  function compilePineScript(source, scriptId) {
    if (/^\s*\/\/\s*@mode\s*=\s*pinejs/m.test(source) || /^\s*\(\s*\{[\s\S]*main\s*:/m.test(source)) {
      return compilePineJSMode(source, scriptId);
    }

    // 1. Strip comments and join multi-line statements (unclosed parens or trailing operators)
    const rawLines = source.replace(/\r\n/g, "\n").split("\n");
    const statements = [];
    let pendingText = "";
    let pendingStartLine = 1;
    let parenDepth = 0;

    for (let idx = 0; idx < rawLines.length; idx++) {
      const line = rawLines[idx];
      let cleaned = "";
      let inStr = null;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inStr) {
          cleaned += ch;
          if (ch === inStr && line[i - 1] !== "\\") inStr = null;
          continue;
        }
        if (ch === '"' || ch === "'") {
          inStr = ch;
          cleaned += ch;
          continue;
        }
        if (ch === "/" && line[i + 1] === "/") {
          break;
        }
        if (ch === "(" || ch === "[") parenDepth++;
        else if (ch === ")" || ch === "]") parenDepth = Math.max(0, parenDepth - 1);
        cleaned += ch;
      }
      const trimmed = cleaned.trim();
      if (!trimmed) continue;

      if (!pendingText) {
        pendingStartLine = idx + 1;
        pendingText = trimmed;
      } else {
        pendingText += " " + trimmed;
      }

      const continuesOnNextLine =
        parenDepth > 0 || /[,+\-*/?:\\]$|\b(?:and|or)\s*$/.test(pendingText);
      if (!continuesOnNextLine) {
        statements.push({ lineNo: pendingStartLine, text: pendingText });
        pendingText = "";
        parenDepth = 0;
      }
    }
    if (pendingText) {
      statements.push({ lineNo: pendingStartLine, text: pendingText });
    }

    let title = "Custom Pine Script";
    let shortTitle = "CustomPine";
    let overlay = true;
    let precision = 2;
    let formatType = "price";
    let maxHistoryLookback = 0;

    const inputsMeta = [];
    const defaultInputs = {};
    const plotsMeta = [];
    const stylesMeta = {};
    const defaultStyles = {};
    const bandsMeta = [];
    const defaultBands = [];
    const filledAreas = [];
    const filledAreasStyle = {};

    const handleMap = new Map(); // varName -> { type: 'plot'|'hline', id: string }
    const declaredVars = new Set();
    const plotExpressions = []; // { exprJs, offset }
    const bodyLinesJs = [];

    function translateExprToJs(expr) {
      let s = expr.trim();
      // Quote bare hex colors like #2962FF outside quotes
      s = s.replace(/(^|[^"'\w])(#[0-9a-fA-F]{6,8})\b/g, '$1"$2"');
      // Replace Pine logical operators
      s = s.replace(/\band\b/g, "&&").replace(/\bor\b/g, "||").replace(/\bnot\b/g, "!");
      // Replace series indexing: ident[idx] -> __rt.hist(__s_ident, idx)
      s = s.replace(/\b([a-zA-Z_]\w*)\s*\[\s*([^\]]+)\s*\]/g, (m, name, idxExpr) => {
        const numIdx = parseInt(idxExpr.trim(), 10);
        if (Number.isFinite(numIdx) && numIdx > maxHistoryLookback) {
          maxHistoryLookback = numIdx;
        }
        if (["open", "high", "low", "close", "volume", "hl2", "hlc3", "ohlc4", "time"].includes(name)) {
          return `__rt.hist(__s_${name}, ${translateExprToJs(idxExpr)})`;
        }
        if (declaredVars.has(name)) {
          return `__rt.hist(__s_${name}, ${translateExprToJs(idxExpr)})`;
        }
        return m;
      });
      // Replace standalone ta.* calls
      s = s.replace(/\bta\.([a-zA-Z_]\w*)\s*\(/g, "__rt.ta.$1(");
      // Support v4 standalone TA calls if not prefixed with ta.
      s = s.replace(
        /(^|[^.\w])(sma|ema|rma|wma|vwma|swma|rsi|atr|tr|stdev|dev|highest|lowest|change|mom|roc|cci|stoch|cum|sum|linreg|sar|crossover|crossunder|cross|rising|falling|macd|bb)\s*\(/g,
        "$1__rt.ta.$2("
      );
      // Replace math.* calls
      s = s.replace(/\bmath\.([a-zA-Z_]\w*)\s*\(/g, "__rt.math.$1(");
      // Replace nz(), na(), fixnan(), iff()
      s = s.replace(/(^|[^.\w])nz\s*\(/g, "$1__rt.nz(");
      s = s.replace(/(^|[^.\w])na\s*\(/g, "$1__rt.naFn(");
      s = s.replace(/(^|[^.\w])fixnan\s*\(/g, "$1__rt.fixnan(");
      s = s.replace(/(^|[^.\w])iff\s*\(/g, "$1__rt.iff(");
      return s;
    }

    function registerInput(kind, argsStr) {
      const { positional, named } = parseCallArgs(argsStr);
      const defRaw = named.defval ?? positional[0] ?? "14";
      const titleRaw = named.title ?? positional[1] ?? ("Input " + (inputsMeta.length + 1));
      const inpTitle = unquote(titleRaw);
      const id = "in_" + inputsMeta.length;

      if (kind === "source") {
        const srcName = unquote(defRaw).toLowerCase() || "close";
        inputsMeta.push({
          id,
          name: inpTitle,
          type: "source",
          defval: srcName,
          options: ["open", "high", "low", "close", "hl2", "hlc3", "ohlc4"],
        });
        defaultInputs[id] = srcName;
        return `__getSource(${inputsMeta.length - 1})`;
      }

      if (kind === "bool") {
        const defVal = defRaw === "true";
        inputsMeta.push({ id, name: inpTitle, type: "bool", defval: defVal });
        defaultInputs[id] = defVal;
        return `Boolean(__input(${inputsMeta.length - 1}))`;
      }

      if (kind === "string") {
        const defVal = unquote(defRaw);
        inputsMeta.push({ id, name: inpTitle, type: "text", defval: defVal });
        defaultInputs[id] = defVal;
        return `String(__input(${inputsMeta.length - 1}))`;
      }

      const numVal = parseFloat(defRaw);
      const isFloat = kind === "float" || (kind === "auto" && defRaw.includes("."));
      const defVal = Number.isFinite(numVal) ? numVal : 14;
      const minVal = named.minval !== undefined ? parseFloat(named.minval) : (isFloat ? 0.0001 : 1);
      const maxVal = named.maxval !== undefined ? parseFloat(named.maxval) : 2000;
      const stepVal = named.step !== undefined ? parseFloat(named.step) : (isFloat ? 0.1 : 1);

      inputsMeta.push({
        id,
        name: inpTitle,
        type: isFloat ? "float" : "integer",
        defval: defVal,
        min: minVal,
        max: maxVal,
        step: stepVal,
      });
      defaultInputs[id] = defVal;
      return `Number(__input(${inputsMeta.length - 1}))`;
    }

    function registerPlot(argsStr, lhsVar, defaultStyleExpr) {
      const { positional, named } = parseCallArgs(argsStr);
      if (positional.length === 0 && !named.series) {
        throw new Error("plot() 缺少数据序列参数");
      }
      const seriesExpr = named.series || positional[0];
      const titleRaw = named.title || positional[1] || ("Plot " + (plotsMeta.length + 1));
      const colorRaw = named.color || positional[2] || "color.blue";
      const linewidthRaw = named.linewidth || positional[3] || (defaultStyleExpr ? "4" : "2");
      const styleRaw = named.style || defaultStyleExpr || "";
      const offsetRaw = named.offset || "0";
      const transpRaw = named.transp || "0";
      const showLastRaw = named.show_last;

      const pid = "plot_" + plotsMeta.length;
      const plotTitle = unquote(titleRaw);
      const plotColor = resolveColorExpr(colorRaw);
      const transp = Math.max(resolveTransparencyExpr(colorRaw), parseFloat(transpRaw) || 0);
      const lw = Math.min(Math.max(parseInt(linewidthRaw, 10) || 2, 1), 8);
      const plottype = resolvePlotType(styleRaw);
      const offset = parseInt(offsetRaw, 10) || 0;

      if (Math.abs(offset) > maxHistoryLookback) {
        maxHistoryLookback = Math.abs(offset);
      }

      plotsMeta.push({ id: pid, type: "line" });
      stylesMeta[pid] = {
        title: plotTitle,
        histogramBase: 0,
        joinPoints: false,
      };
      defaultStyles[pid] = {
        linestyle: 0,
        linewidth: lw,
        plottype,
        trackPrice: false,
        transparency: transp,
        visible: true,
        // 15 = pane + price scale + status line + data window (Pine display.all).
        display: 15,
        color: plotColor,
      };

      let exprJs = translateExprToJs(seriesExpr);
      if (defaultStyleExpr === "plot.style_circles") {
        // For plotshape/plotchar: if expression evaluates to boolean true/false, plot at close when true, NaN when false
        exprJs = `((__v) => (typeof __v === "boolean" ? (__v ? close : NaN) : __rt.asNum(__v)))(${exprJs})`;
      }
      if (showLastRaw !== undefined && parseInt(showLastRaw, 10) === 1) {
        exprJs = `(barstate.islast ? (${exprJs}) : NaN)`;
      }

      plotExpressions.push({
        exprJs,
        offset,
      });

      if (lhsVar) {
        handleMap.set(lhsVar, { type: "plot", id: pid });
      }
    }

    function registerHline(argsStr, lhsVar) {
      const { positional, named } = parseCallArgs(argsStr);
      const priceRaw = named.price || positional[0] || "0";
      const titleRaw = named.title || positional[1] || ("Level " + (bandsMeta.length + 1));
      const colorRaw = named.color || positional[2] || "color.gray";
      const styleRaw = named.linestyle || positional[3] || "hline.style_dashed";
      const lwRaw = named.linewidth || positional[4] || "1";

      const hid = "hline_" + bandsMeta.length;
      bandsMeta.push({
        id: hid,
        isHidden: false,
        name: unquote(titleRaw),
      });
      defaultBands.push({
        color: resolveColorExpr(colorRaw),
        linestyle: resolveHlineStyle(styleRaw),
        linewidth: parseInt(lwRaw, 10) || 1,
        value: parseFloat(priceRaw) || 0,
        visible: true,
      });

      if (lhsVar) {
        handleMap.set(lhsVar, { type: "hline", id: hid });
      }
    }

    function registerFill(argsStr) {
      const { positional, named } = parseCallArgs(argsStr);
      const id1Name = (named.plot1 || named.hline1 || positional[0] || "").trim();
      const id2Name = (named.plot2 || named.hline2 || positional[1] || "").trim();
      const h1 = handleMap.get(id1Name);
      const h2 = handleMap.get(id2Name);
      if (!h1 || !h2 || h1.type !== h2.type) return;

      const fid = "fill_" + filledAreas.length;
      const colorRaw = named.color || positional[2] || "color.new(color.blue, 82)";
      const transpRaw = named.transp || "82";
      const fillTitle = unquote(named.title || positional[3] || "Background");
      const transp = resolveTransparencyExpr(colorRaw) || parseFloat(transpRaw) || 82;

      filledAreas.push({
        id: fid,
        objAId: h1.id,
        objBId: h2.id,
        type: h1.type === "plot" ? "plot_plot" : "hline_hline",
        title: fillTitle,
        isHidden: false,
        fillgaps: false,
      });
      filledAreasStyle[fid] = {
        color: resolveColorExpr(colorRaw),
        transparency: transp,
        visible: true,
      };
    }

    // 2. Process statements
    for (const stmt of statements) {
      const line = stmt.text;

      // Ignore import / alertcondition / bgcolor / barcolor statements
      if (/^(?:import\s+|alertcondition\s*\(|bgcolor\s*\(|barcolor\s*\()/.test(line)) {
        continue;
      }

      // indicator(...) or study(...)
      const indMatch = line.match(/^(?:indicator|study)\s*\(([\s\S]*)\)$/);
      if (indMatch) {
        const { positional, named } = parseCallArgs(indMatch[1]);
        title = unquote(named.title || positional[0] || title);
        shortTitle = unquote(named.shorttitle || named.shortTitle || positional[1] || title);
        if (named.overlay !== undefined) overlay = named.overlay === "true";
        else if (positional[2] !== undefined) overlay = positional[2] === "true";
        if (named.precision !== undefined) precision = parseInt(named.precision, 10) || 2;
        if (named.format) {
          if (named.format.includes("volume")) formatType = "volume";
          else if (named.format.includes("percent")) formatType = "percent";
        }
        continue;
      }

      // plot(...)
      const plotMatch = line.match(/^(?:([a-zA-Z_]\w*)\s*=\s*)?plot\s*\(([\s\S]*)\)$/);
      if (plotMatch) {
        registerPlot(plotMatch[2], plotMatch[1]);
        continue;
      }

      // plotshape(...) / plotchar(...) / plotarrow(...)
      const shapeMatch = line.match(/^(?:([a-zA-Z_]\w*)\s*=\s*)?(?:plotshape|plotchar|plotarrow)\s*\(([\s\S]*)\)$/);
      if (shapeMatch) {
        registerPlot(shapeMatch[2], shapeMatch[1], "plot.style_circles");
        continue;
      }

      // hline(...)
      const hlineMatch = line.match(/^(?:([a-zA-Z_]\w*)\s*=\s*)?hline\s*\(([\s\S]*)\)$/);
      if (hlineMatch) {
        registerHline(hlineMatch[2], hlineMatch[1]);
        continue;
      }

      // fill(...)
      const fillMatch = line.match(/^fill\s*\(([\s\S]*)\)$/);
      if (fillMatch) {
        registerFill(fillMatch[1]);
        continue;
      }

      // Tuple destructuring: [a, b, c] = expr
      const tupleMatch = line.match(/^\[\s*([a-zA-Z_]\w*(?:\s*,\s*[a-zA-Z_]\w*)+)\s*\]\s*=\s*([\s\S]+)$/);
      if (tupleMatch) {
        const names = tupleMatch[1].split(",").map((s) => s.trim());
        const rhsJs = translateExprToJs(tupleMatch[2]);
        bodyLinesJs.push(`const [${names.join(", ")}] = ${rhsJs};`);
        for (const n of names) {
          declaredVars.add(n);
          bodyLinesJs.push(`const __s_${n} = __rt.asSeries(${n});`);
        }
        continue;
      }

      // Variable assignment: [var|varip] [float|int|bool|string|color|series] name = expr OR name := expr
      const assignMatch = line.match(/^(?:(?:var|varip)\s+)?(?:(?:float|int|bool|string|color|series)\s+)?([a-zA-Z_]\w*)\s*(:?=)\s*([\s\S]+)$/);
      if (assignMatch) {
        const varName = assignMatch[1];
        const op = assignMatch[2];
        const rhs = assignMatch[3].trim();

        // Check if RHS is input.*(...)
        const inputMatch = rhs.match(/^input(?:\.(int|float|bool|source|string))?\s*\(([\s\S]*)\)$/);
        if (inputMatch) {
          const kind = inputMatch[1] || "auto";
          const inputJs = registerInput(kind, inputMatch[2]);
          declaredVars.add(varName);
          bodyLinesJs.push(`let ${varName} = ${inputJs};`);
          bodyLinesJs.push(`const __s_${varName} = __rt.asSeries(${varName});`);
          continue;
        }

        const rhsJs = translateExprToJs(rhs);
        if (op === ":=" && declaredVars.has(varName)) {
          bodyLinesJs.push(`${varName} = ${rhsJs};`);
          bodyLinesJs.push(`__rt.asSeries(${varName});`);
        } else {
          declaredVars.add(varName);
          bodyLinesJs.push(`let ${varName} = ${rhsJs};`);
          bodyLinesJs.push(`const __s_${varName} = __rt.asSeries(${varName});`);
        }
        continue;
      }
    }

    if (plotsMeta.length === 0) {
      throw new Error("脚本中至少需要包含一条 plot(...) 语句用于绘制曲线");
    }

    const returnItemsJs = plotExpressions.map((p) =>
      p.offset ? `{ value: __rt.asNum(${p.exprJs}), offset: ${p.offset} }` : `__rt.asNum(${p.exprJs})`
    );

    const depthLineJs =
      maxHistoryLookback > 0 &&
      `if (ctx && typeof ctx.setMinimumAdditionalDepth === "function") { ctx.setMinimumAdditionalDepth(${maxHistoryLookback + 5}); }`
        ? `if (ctx && typeof ctx.setMinimumAdditionalDepth === "function") { ctx.setMinimumAdditionalDepth(${maxHistoryLookback + 5}); }`
        : "";

    const generatedFnBody = `
      const Std = PineJS.Std;
      ${depthLineJs}
      const open = Std.open(ctx);
      const high = Std.high(ctx);
      const low = Std.low(ctx);
      const close = Std.close(ctx);
      const volume = Std.volume(ctx);
      const hl2 = Std.hl2(ctx);
      const hlc3 = Std.hlc3(ctx);
      const ohlc4 = Std.ohlc4(ctx);
      const time = Std.time(ctx);
      const na = NaN;
      const bar_index = (ctx && ctx.symbol && Number.isFinite(ctx.symbol.index) && ctx.symbol.index >= 0) ? ctx.symbol.index : 0;
      const last_bar_index = bar_index;
      const barstate = {
        islast: Boolean(ctx && ctx.symbol && ctx.symbol.isLastBar),
        isfirst: Boolean(ctx && ctx.symbol && ctx.symbol.isFirstBar),
        isrealtime: Boolean(ctx && ctx.symbol && ctx.symbol.isLastBar && !ctx.symbol.isBarClosed),
        ishistory: Boolean(!ctx || !ctx.symbol || !ctx.symbol.isLastBar),
        isconfirmed: Boolean(ctx && ctx.symbol && ctx.symbol.isBarClosed),
        isnew: Boolean(ctx && ctx.symbol && ctx.symbol.isNewBar),
        islastconfirmedhistory: Boolean(ctx && ctx.symbol && ctx.symbol.isLastBar && ctx.symbol.isBarClosed),
      };
      const instrument = ctx.symbol || {};
      const info = instrument.info || {};
      const syminfo = {
        ticker: instrument.ticker || info.name || "",
        tickerid: instrument.tickerid || info.ticker || "",
        mintick: instrument.minTick || 0.01,
        timezone: info.timezone || (typeof instrument.timezone === "string" ? instrument.timezone : "Etc/UTC"),
        currency: instrument.currencyCode || info.currency_code || "",
        type: info.type || instrument.type || "",
      };
      const timeframe = {
        period: String((ctx && ctx.symbol && (ctx.symbol.period || ctx.symbol.resolution)) || "1D"),
        isdwm: Boolean(Std.isdwm(ctx)),
        isintraday: Boolean(Std.isintraday(ctx)),
        isdaily: Boolean(Std.isdaily(ctx)),
        isweekly: Boolean(Std.isweekly(ctx)),
        ismonthly: Boolean(Std.ismonthly(ctx)),
      };
      const color = ${JSON.stringify(COLOR_MAP)};
      color.new = (c) => c;
      const __s_open = ctx.new_var(open);
      const __s_high = ctx.new_var(high);
      const __s_low = ctx.new_var(low);
      const __s_close = ctx.new_var(close);
      const __s_volume = ctx.new_var(volume);
      const __s_hl2 = ctx.new_var(hl2);
      const __s_hlc3 = ctx.new_var(hlc3);
      const __s_ohlc4 = ctx.new_var(ohlc4);
      const __s_time = ctx.new_var(time);
      const __getSource = (idx) => {
        const name = String(__input(idx) || "close").toLowerCase();
        switch (name) {
          case "open": return open;
          case "high": return high;
          case "low": return low;
          case "hl2": return hl2;
          case "hlc3": return hlc3;
          case "ohlc4": return ohlc4;
          default: return close;
        }
      };
      ${bodyLinesJs.join("\n      ")}
      return [${returnItemsJs.join(", ")}];
    `;

    let compiledRunner;
    try {
      compiledRunner = new Function("ctx", "__input", "PineJS", "__rt", generatedFnBody);
    } catch (err) {
      throw new Error("表达式语法错误: " + err.message);
    }

    // Dry-run check to catch ReferenceError / undefined identifiers at compile time!
    try {
      const { mockCtx, mockPineJS } = createDryRunEnv();
      const mockInput = (idx) => {
        const item = inputsMeta[idx];
        return item ? item.defval : 14;
      };
      const mockRt = createPineRuntime(mockCtx, mockInput, mockPineJS);
      compiledRunner(mockCtx, mockInput, mockPineJS, mockRt);
    } catch (err) {
      throw new Error("脚本运行校验失败: " + (err && err.message ? err.message : String(err)));
    }

    const metainfo = {
      _metainfoVersion: 53,
      id: scriptId ? scriptStudyId(scriptId) : title + "@tv-basicstudies-1",
      name: title,
      description: title,
      shortDescription: shortTitle,
      is_price_study: overlay,
      is_custom_study: true,
      format: { type: formatType, precision },
      plots: plotsMeta,
      styles: stylesMeta,
      inputs: inputsMeta,
      bands: bandsMeta,
      filledAreas,
      palettes: {},
      defaults: {
        styles: defaultStyles,
        inputs: defaultInputs,
        bands: defaultBands,
        filledAreasStyle,
      },
    };

    const indicator = {
      name: title,
      metainfo,
      constructor: function () {
        this.main = function (ctx, inputCallback) {
          this._context = ctx;
          this._input = inputCallback;
          try {
            const rt = createPineRuntime(ctx, inputCallback, pineJSRef);
            return compiledRunner(ctx, inputCallback, pineJSRef, rt);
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
        mode: "Pine Script",
        title,
        shortTitle,
        overlay,
        inputsCount: inputsMeta.length,
        plotsCount: plotsMeta.length,
        hlinesCount: bandsMeta.length,
        fillsCount: filledAreas.length,
      },
    };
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
      if (drafts.get(id) === code) drafts.delete(id);
      const showTarget = currentScriptId === id && editing.getValue() === code;
      if (showTarget) {
        currentScriptId = target.id;
        job.id = target.id;
        persistCurrentScriptSelection();
        renderScriptSelect();
        showScript();
      }
      window.tvChartPersistence?.save();
      await saveScriptsPersistence(target.id);
      finishJob(job, `已添加「${summary.title}」 · ${Math.round(performance.now() - t0)} ms`);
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
          <div><button id="pine-replace-btn" type="button">查找并替换</button>
               <button id="pine-remove-btn" type="button">从图表移除指标</button>
               <button id="pine-reset-btn" type="button">恢复内置模板</button>
               <button id="pine-delete-btn" type="button">删除自定义脚本</button></div>
        </details>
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
    byId("pine-run-btn").addEventListener("click", runCurrentScript);
    byId("pine-remove-btn").addEventListener("click", async () => {
      const job = startJob();
      try {
        const removed = await removeCurrentIndicatorFromChart();
        if (removed) window.tvChartPersistence?.save();
        finishJob(job, removed ? "已从图表移除指标" : "当前图表没有这个指标");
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
        window.tvChartPersistence?.save();
        finishJob(job, "已删除「" + cur.name + "」");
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
