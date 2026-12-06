// Pine Script v5/v6 Compiler, Runtime & Charting Library v31 Drawing Overlay Engine
// Designed for direct import and execution of official TradingView Pine scripts.
(() => {
  "use strict";

  // =========================================================================
  // 1. Constants & Color Utilities
  // =========================================================================
  const COLOR_MAP = {
    aqua: "#00BCD4",
    black: "#363A45",
    blue: "#2962FF",
    fuchsia: "#E040FB",
    gray: "#787B86",
    green: "#4CAF50",
    lime: "#00E676",
    maroon: "#880E4F",
    navy: "#311B92",
    olive: "#808000",
    orange: "#FF9800",
    purple: "#9C27B0",
    red: "#FF5252",
    silver: "#B2B5BE",
    teal: "#00897B",
    white: "#FFFFFF",
    yellow: "#FFEB3B",
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function parseColorComponents(c) {
    if (!c || typeof c !== "string") return { r: 41, g: 98, b: 255, a: 1 };
    const s = c.trim();
    const lower = s.toLowerCase();
    if (COLOR_MAP[lower]) return parseColorComponents(COLOR_MAP[lower]);
    if (s.startsWith("#")) {
      const hex = s.slice(1);
      if (hex.length === 3) {
        return {
          r: parseInt(hex[0] + hex[0], 16),
          g: parseInt(hex[1] + hex[1], 16),
          b: parseInt(hex[2] + hex[2], 16),
          a: 1,
        };
      }
      if (hex.length === 6) {
        return {
          r: parseInt(hex.slice(0, 2), 16),
          g: parseInt(hex.slice(2, 4), 16),
          b: parseInt(hex.slice(4, 6), 16),
          a: 1,
        };
      }
      if (hex.length === 8) {
        return {
          r: parseInt(hex.slice(0, 2), 16),
          g: parseInt(hex.slice(2, 4), 16),
          b: parseInt(hex.slice(4, 6), 16),
          a: parseInt(hex.slice(6, 8), 16) / 255,
        };
      }
    }
    const rgba = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
    if (rgba) {
      return {
        r: clamp(Math.round(Number(rgba[1])), 0, 255),
        g: clamp(Math.round(Number(rgba[2])), 0, 255),
        b: clamp(Math.round(Number(rgba[3])), 0, 255),
        a: rgba[4] !== undefined ? clamp(Number(rgba[4]), 0, 1) : 1,
      };
    }
    return { r: 41, g: 98, b: 255, a: 1 };
  }

  function toHex6(r, g, b) {
    const h = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
    return "#" + h(r) + h(g) + h(b);
  }

  function toRgbaString(r, g, b, a) {
    const cr = clamp(Math.round(r), 0, 255);
    const cg = clamp(Math.round(g), 0, 255);
    const cb = clamp(Math.round(b), 0, 255);
    const ca = clamp(Number.isFinite(a) ? a : 1, 0, 1);
    if (ca >= 0.999) return toHex6(cr, cg, cb);
    return `rgba(${cr}, ${cg}, ${cb}, ${Number(ca.toFixed(4))})`;
  }

  function colorToCss(c) {
    if (!c || c === "na" || Number.isNaN(c)) return null;
    const { r, g, b, a } = parseColorComponents(String(c));
    if (a <= 0.001) return "rgba(0, 0, 0, 0)";
    return toRgbaString(r, g, b, a);
  }

  function pineColorNew(...args) {
    const a = bindArgs(args, ["color", "transp"], { transp: 0 });
    if (a.color === undefined || a.color === null || Number.isNaN(a.color)) return null;
    const { r, g, b } = parseColorComponents(String(a.color));
    const t = Number.isFinite(Number(a.transp)) ? clamp(Number(a.transp), 0, 100) : 0;
    return toRgbaString(r, g, b, 1 - t / 100);
  }

  function pineColorRgb(...args) {
    const a = bindArgs(args, ["red", "green", "blue", "transp"], { red: 0, green: 0, blue: 0, transp: 0 });
    const t = a.transp !== undefined && Number.isFinite(Number(a.transp)) ? clamp(Number(a.transp), 0, 100) : 0;
    return toRgbaString(Number(a.red) || 0, Number(a.green) || 0, Number(a.blue) || 0, 1 - t / 100);
  }

  function pineColorFromGradient(...args) {
    const a = bindArgs(args, ["value", "bottom_value", "top_value", "bottom_color", "top_color"]);
    const v = Number(a.value), lo = Number(a.bottom_value), hi = Number(a.top_value);
    if (!Number.isFinite(v)) return null;
    const ratio = hi === lo ? 0.5 : clamp((v - lo) / (hi - lo), 0, 1);
    const c1 = parseColorComponents(String(a.bottom_color));
    const c2 = parseColorComponents(String(a.top_color));
    return toRgbaString(
      c1.r + (c2.r - c1.r) * ratio,
      c1.g + (c2.g - c1.g) * ratio,
      c1.b + (c2.b - c1.b) * ratio,
      c1.a + (c2.a - c1.a) * ratio
    );
  }

  function createColorNamespace() {
    const ns = { ...COLOR_MAP };
    ns.new = pineColorNew;
    ns.rgb = pineColorRgb;
    ns.from_gradient = pineColorFromGradient;
    ns.r = (c) => parseColorComponents(String(c)).r;
    ns.g = (c) => parseColorComponents(String(c)).g;
    ns.b = (c) => parseColorComponents(String(c)).b;
    ns.t = (c) => Math.round((1 - parseColorComponents(String(c)).a) * 100);
    return ns;
  }

  function unquote(s) {
    if (!s) return "";
    const t = String(s).trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1).replace(/\\(["'\\nrt])/g, (_, ch) => {
        if (ch === "n") return "\n";
        if (ch === "r") return "\r";
        if (ch === "t") return "\t";
        return ch;
      });
    }
    return t;
  }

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
        depth = Math.max(0, depth - 1);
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
    const positional = [];
    const named = {};
    const parts = splitTopLevelArgs(argStr);
    for (const p of parts) {
      const m = p.match(/^([a-zA-Z_]\w*)\s*=\s*(?!=)([\s\S]+)$/);
      if (m) {
        named[m[1]] = m[2].trim();
      } else {
        positional.push(p);
      }
    }
    return { positional, named };
  }

  function resolveColorExpr(expr, colorVars) {
    if (!expr) return "#2962FF";
    const t = expr.trim();
    if (colorVars && colorVars.has(t)) return colorVars.get(t);
    if (t.startsWith('"') || t.startsWith("'")) return unquote(t);
    if (t.startsWith("#")) {
      const { r, g, b } = parseColorComponents(t);
      return toHex6(r, g, b);
    }
    const newMatch = t.match(/^color\.new\s*\(([\s\S]+)\)$/);
    if (newMatch) {
      const parts = splitTopLevelArgs(newMatch[1]);
      return resolveColorExpr(parts[0], colorVars);
    }
    const rgbMatch = t.match(/^color\.rgb\s*\(([\s\S]+)\)$/);
    if (rgbMatch) {
      const parts = splitTopLevelArgs(rgbMatch[1]);
      return toHex6(parseFloat(parts[0]) || 0, parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0);
    }
    const colorProp = t.match(/^color\.([a-zA-Z]+)$/);
    if (colorProp) {
      return COLOR_MAP[colorProp[1].toLowerCase()] || "#2962FF";
    }
    return "#2962FF";
  }

  function resolveTransparencyExpr(expr) {
    if (!expr) return 0;
    const t = expr.trim();
    if (t.startsWith("#") && t.length === 9) {
      const alpha = parseInt(t.slice(7, 9), 16) / 255;
      return Math.round((1 - alpha) * 100);
    }
    const newMatch = t.match(/^color\.new\s*\(([\s\S]+)\)$/);
    if (newMatch) {
      const parts = splitTopLevelArgs(newMatch[1]);
      const tr = parseFloat(parts[1]);
      return Number.isFinite(tr) ? clamp(tr, 0, 100) : 0;
    }
    const rgbMatch = t.match(/^color\.rgb\s*\(([\s\S]+)\)$/);
    if (rgbMatch) {
      const parts = splitTopLevelArgs(rgbMatch[1]);
      if (parts.length >= 4) {
        const tr = parseFloat(parts[3]);
        return Number.isFinite(tr) ? clamp(tr, 0, 100) : 0;
      }
    }
    return 0;
  }

  // Exact LineStudyPlotStyle enum values from Charting Library v31.1.0
  function resolvePlotType(styleExpr) {
    if (!styleExpr) return 0;
    const s = String(styleExpr).trim().toLowerCase();
    if (s.includes("histogram")) return 1;
    if (s.includes("cross")) return 3;
    if (s.includes("areabr") || s.includes("area_with_breaks")) return 8;
    if (s.includes("area")) return 4;
    if (s.includes("columns")) return 5;
    if (s.includes("circles") || s.includes("circle")) return 6;
    if (s.includes("linebr") || s.includes("line_with_breaks")) return 7;
    if (s.includes("stepline_diamond")) return 10;
    if (s.includes("steplinebr")) return 11;
    if (s.includes("stepline") || s.includes("step_line")) return 9;
    return 0;
  }

  function resolveHlineStyle(styleExpr) {
    if (!styleExpr) return 2;
    const s = String(styleExpr).trim().toLowerCase();
    if (s.includes("solid")) return 0;
    if (s.includes("dotted")) return 1;
    return 2;
  }

  function resolveShapeStyle(styleExpr) {
    const s = String(styleExpr || "").toLowerCase();
    if (s.includes("triangleup")) return "shape_triangle_up";
    if (s.includes("triangledown")) return "shape_triangle_down";
    if (s.includes("arrowup")) return "shape_arrow_up";
    if (s.includes("arrowdown")) return "shape_arrow_down";
    if (s.includes("labelup")) return "shape_label_up";
    if (s.includes("labeldown")) return "shape_label_down";
    if (s.includes("diamond")) return "shape_diamond";
    if (s.includes("flag")) return "shape_flag";
    if (s.includes("square")) return "shape_square";
    if (s.includes("xcross")) return "shape_xcross";
    if (s.includes("cross")) return "shape_cross";
    if (s.includes("circle")) return "shape_circle";
    return "shape_triangle_up";
  }

  function resolveShapeLocation(locExpr) {
    const s = String(locExpr || "").toLowerCase();
    if (s.includes("abovebar")) return "AboveBar";
    if (s.includes("belowbar")) return "BelowBar";
    if (s.includes("top")) return "Top";
    if (s.includes("bottom")) return "Bottom";
    if (s.includes("absolute")) return "Absolute";
    return "AboveBar";
  }

  // =========================================================================
  // 2. Pine Script Tokenizer & Expression Transpiler
  // =========================================================================
  const PINE_BUILTINS_SERIES = new Set([
    "open", "high", "low", "close", "volume", "hl2", "hlc3", "ohlc4", "hlcc4", "time", "time_close",
  ]);

  const V4_TA_FUNCS = new Set([
    "sma", "ema", "rma", "wma", "vwma", "swma", "hma", "alma", "rsi", "atr", "tr",
    "stdev", "variance", "dev", "highest", "lowest", "highestbars", "lowestbars",
    "change", "mom", "roc", "cci", "stoch", "cum", "sum", "linreg", "sar",
    "crossover", "crossunder", "cross", "rising", "falling", "macd", "bb", "bbw",
    "kc", "pivothigh", "pivotlow", "valuewhen", "barssince", "supertrend", "vwap",
  ]);

  const TYPE_KEYWORDS = new Set([
    "int", "float", "bool", "string", "color", "line", "label", "box", "table", "linefill", "polyline",
  ]);

  const QUALIFIER_KEYWORDS = new Set(["series", "simple", "const", "input"]);

  function tokenizeExpr(expr) {
    const tokens = [];
    const len = expr.length;
    let i = 0;
    while (i < len) {
      const ch = expr[i];
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
        i++;
        continue;
      }
      // String literals
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let j = i + 1;
        while (j < len) {
          if (expr[j] === "\\" && j + 1 < len) {
            j += 2;
            continue;
          }
          if (expr[j] === quote) {
            j++;
            break;
          }
          j++;
        }
        tokens.push({ type: "STRING", value: expr.slice(i, j) });
        i = j;
        continue;
      }
      // Hex color literal: #RRGGBB or #RRGGBBAA
      if (ch === "#") {
        let j = i + 1;
        while (j < len && /[0-9a-fA-F]/.test(expr[j])) j++;
        if (j - i === 7 || j - i === 9 || j - i === 4) {
          tokens.push({ type: "COLOR", value: expr.slice(i, j) });
          i = j;
          continue;
        }
      }
      // Number literals (including 10., .5, 1e-5)
      if (/[0-9]/.test(ch) || (ch === "." && i + 1 < len && /[0-9]/.test(expr[i + 1]))) {
        let j = i;
        while (j < len && /[0-9]/.test(expr[j])) j++;
        if (j < len && expr[j] === "." && !(j + 1 < len && /[a-zA-Z_]/.test(expr[j + 1]))) {
          j++;
          while (j < len && /[0-9]/.test(expr[j])) j++;
        }
        if (j < len && (expr[j] === "e" || expr[j] === "E")) {
          let k = j + 1;
          if (k < len && (expr[k] === "+" || expr[k] === "-")) k++;
          if (k < len && /[0-9]/.test(expr[k])) {
            j = k;
            while (j < len && /[0-9]/.test(expr[j])) j++;
          }
        }
        tokens.push({ type: "NUMBER", value: expr.slice(i, j) });
        i = j;
        continue;
      }
      // Identifiers
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i + 1;
        while (j < len && /[a-zA-Z0-9_]/.test(expr[j])) j++;
        tokens.push({ type: "IDENT", value: expr.slice(i, j) });
        i = j;
        continue;
      }
      // Two-char operators
      const two = expr.slice(i, i + 2);
      if ([":=", "+=", "-=", "*=", "/=", "%=", "==", "!=", "<=", ">=", "=>", "&&", "||"].includes(two)) {
        tokens.push({ type: "OP", value: two });
        i += 2;
        continue;
      }
      tokens.push({ type: "OP", value: ch });
      i++;
    }
    return tokens;
  }

  function findMatching(tokens, openIdx, openCh, closeCh) {
    let depth = 0;
    for (let i = openIdx; i < tokens.length; i++) {
      if (tokens[i].type === "OP") {
        if (tokens[i].value === openCh) depth++;
        else if (tokens[i].value === closeCh) {
          depth--;
          if (depth === 0) return i;
        }
      }
    }
    return tokens.length - 1;
  }

  function splitTokenArgs(tokens) {
    const groups = [];
    let cur = [];
    let depth = 0;
    for (const tok of tokens) {
      if (tok.type === "OP" && (tok.value === "(" || tok.value === "[" || tok.value === "{")) depth++;
      else if (tok.type === "OP" && (tok.value === ")" || tok.value === "]" || tok.value === "}")) depth = Math.max(0, depth - 1);
      if (tok.type === "OP" && tok.value === "," && depth === 0) {
        groups.push(cur);
        cur = [];
        continue;
      }
      cur.push(tok);
    }
    if (cur.length > 0) groups.push(cur);
    return groups;
  }

  function translateTokens(tokens, ctx) {
    // ctx: { seriesVars: Set, localVars: Set, userFuncs: Set, trackLookback(n) }
    const out = [];
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];

      // Strip generic type parameters on array.new<T>(...) / matrix.new<T>(...)
      if (
        tok.type === "IDENT" &&
        tok.value === "new" &&
        out.length >= 1 &&
        out[out.length - 1] === "." &&
        i + 1 < tokens.length &&
        tokens[i + 1].type === "OP" &&
        tokens[i + 1].value === "<"
      ) {
        let j = i + 2;
        let gDepth = 1;
        while (j < tokens.length && gDepth > 0) {
          if (tokens[j].type === "OP" && tokens[j].value === "<") gDepth++;
          else if (tokens[j].type === "OP" && tokens[j].value === ">") gDepth--;
          j++;
        }
        if (gDepth === 0 && j < tokens.length && tokens[j].type === "OP" && tokens[j].value === "(") {
          out.push("new");
          i = j;
          continue;
        }
      }

      // Color literal -> quoted string
      if (tok.type === "COLOR") {
        out.push(JSON.stringify(tok.value));
        i++;
        continue;
      }

      if (tok.type === "STRING") {
        out.push(tok.value);
        i++;
        continue;
      }

      if (tok.type === "NUMBER") {
        // Normalize trailing dot (e.g. 10. -> 10.0) so member access / syntax is always clean
        out.push(tok.value.endsWith(".") ? tok.value + "0" : tok.value);
        i++;
        continue;
      }

      // Parenthesized expression possibly followed by [idx]
      if (tok.type === "OP" && tok.value === "(") {
        const closeParen = findMatching(tokens, i, "(", ")");
        const inner = translateTokens(tokens.slice(i + 1, closeParen), ctx);
        let exprStr = "(" + inner + ")";
        i = closeParen + 1;
        while (i < tokens.length && tokens[i].type === "OP" && tokens[i].value === "[") {
          const closeBr = findMatching(tokens, i, "[", "]");
          const idxStr = translateTokens(tokens.slice(i + 1, closeBr), ctx);
          exprStr = `__rt.hist(${exprStr}, ${idxStr})`;
          i = closeBr + 1;
        }
        out.push(exprStr);
        continue;
      }

      // Array literal [a, b]
      if (tok.type === "OP" && tok.value === "[") {
        const closeBr = findMatching(tokens, i, "[", "]");
        const inner = translateTokens(tokens.slice(i + 1, closeBr), ctx);
        out.push("[" + inner + "]");
        i = closeBr + 1;
        continue;
      }

      // Logical keywords (not preceded by '.')
      const prevIsDot = out.length > 0 && out[out.length - 1] === ".";
      if (tok.type === "IDENT" && !prevIsDot) {
        if (tok.value === "and") {
          out.push("&&");
          i++;
          continue;
        }
        if (tok.value === "or") {
          out.push("||");
          i++;
          continue;
        }
        if (tok.value === "not") {
          out.push("!");
          i++;
          continue;
        }

        // Namespaced call or property: ns.member(...)
        if (
          i + 2 < tokens.length &&
          tokens[i + 1].type === "OP" &&
          tokens[i + 1].value === "." &&
          tokens[i + 2].type === "IDENT"
        ) {
          const ns = tok.value;
          const member = tokens[i + 2].value;
          const isRuntimeNs = [
            "ta", "math", "array", "matrix", "map", "line", "label", "box", "linefill", "table", "polyline",
            "str", "color", "position", "font", "chart", "request", "plot", "hline", "alert", "currency",
            "scale", "dayofweek", "log", "runtime",
            "extend", "xloc", "yloc", "size", "text", "shape", "location",
            "format", "display", "barmerge", "session", "strategy", "order",
          ].includes(ns);

          // Check for generic type param on array.new<T>(...) / matrix.new<T>(...) / map.new<K,V>(...)
          let nextIdx = i + 3;
          if (
            (ns === "array" || ns === "matrix" || ns === "map") &&
            member === "new" &&
            nextIdx < tokens.length &&
            tokens[nextIdx].type === "OP" &&
            tokens[nextIdx].value === "<"
          ) {
            let gDepth = 1;
            nextIdx++;
            while (nextIdx < tokens.length && gDepth > 0) {
              if (tokens[nextIdx].type === "OP" && tokens[nextIdx].value === "<") gDepth++;
              else if (tokens[nextIdx].type === "OP" && tokens[nextIdx].value === ">") gDepth--;
              nextIdx++;
            }
          }

          if (isRuntimeNs && nextIdx < tokens.length && tokens[nextIdx].type === "OP" && tokens[nextIdx].value === "(") {
            const closeParen = findMatching(tokens, nextIdx, "(", ")");
            const argStr = translateCallArgList(tokens.slice(nextIdx + 1, closeParen), ctx);
            let callExpr = `__rt.${ns}.${member}(${argStr})`;
            i = closeParen + 1;
            while (i < tokens.length && tokens[i].type === "OP" && tokens[i].value === "[") {
              const closeBr = findMatching(tokens, i, "[", "]");
              const idxStr = translateTokens(tokens.slice(i + 1, closeBr), ctx);
              callExpr = `__rt.hist(${callExpr}, ${idxStr})`;
              i = closeBr + 1;
            }
            out.push(callExpr);
            continue;
          }
          if (isRuntimeNs) {
            out.push(`__rt.${ns}.${member}`);
            i += 3;
            continue;
          }
        }

        // Standalone function call: fn(...)
        if (i + 1 < tokens.length && tokens[i + 1].type === "OP" && tokens[i + 1].value === "(") {
          const fnName = tok.value;
          const closeParen = findMatching(tokens, i + 1, "(", ")");
          const argTokens = tokens.slice(i + 2, closeParen);
          const argStr = translateCallArgList(argTokens, ctx);
          let callExpr;
          if (fnName === "nz") callExpr = `__rt.nz(${argStr})`;
          else if (fnName === "na") callExpr = `__rt.naFn(${argStr})`;
          else if (fnName === "fixnan") callExpr = `__rt.fixnan(${argStr})`;
          else if (fnName === "iff") callExpr = `__rt.iff(${argStr})`;
          else if (fnName === "int") callExpr = `__rt.toInt(${argStr})`;
          else if (fnName === "float") callExpr = `__rt.toFloat(${argStr})`;
          else if (fnName === "bool") callExpr = `Boolean(${argStr})`;
          else if (fnName === "string") callExpr = `String(${argStr})`;
          else if (fnName === "tostring") callExpr = `__rt.str.tostring(${argStr})`;
          else if (fnName === "timestamp") callExpr = `__rt.timestamp(${argStr})`;
          else if (fnName === "alert" || fnName === "alertcondition" || fnName === "max_bars_back") {
            callExpr = "undefined";
          } else if (V4_TA_FUNCS.has(fnName) && !ctx.userFuncs.has(fnName) && !ctx.localVars.has(fnName)) {
            callExpr = `__rt.ta.${fnName}(${argStr})`;
          } else {
            callExpr = `${fnName}(${argStr})`;
          }
          i = closeParen + 1;
          while (i < tokens.length && tokens[i].type === "OP" && tokens[i].value === "[") {
            const closeBr = findMatching(tokens, i, "[", "]");
            const idxStr = translateTokens(tokens.slice(i + 1, closeBr), ctx);
            callExpr = `__rt.hist(${callExpr}, ${idxStr})`;
            i = closeBr + 1;
          }
          out.push(callExpr);
          continue;
        }

        // Series indexing: ident[idx]
        if (i + 1 < tokens.length && tokens[i + 1].type === "OP" && tokens[i + 1].value === "[") {
          const name = tok.value;
          const closeBr = findMatching(tokens, i + 1, "[", "]");
          const idxTokens = tokens.slice(i + 2, closeBr);
          const idxStr = translateTokens(idxTokens, ctx);
          const staticNum = idxTokens.length === 1 && idxTokens[0].type === "NUMBER" ? parseInt(idxTokens[0].value, 10) : NaN;
          if (Number.isFinite(staticNum)) ctx.trackLookback(staticNum);
          else ctx.trackLookback("dynamic");

          let exprStr;
          if (!ctx.localVars.has(name) && (PINE_BUILTINS_SERIES.has(name) || ctx.seriesVars.has(name))) {
            exprStr = `__rt.hist(__s_${name}, ${idxStr})`;
          } else {
            exprStr = `__rt.hist(${name}, ${idxStr})`;
          }
          i = closeBr + 1;
          while (i < tokens.length && tokens[i].type === "OP" && tokens[i].value === "[") {
            const cb2 = findMatching(tokens, i, "[", "]");
            const is2 = translateTokens(tokens.slice(i + 1, cb2), ctx);
            exprStr = `__rt.hist(${exprStr}, ${is2})`;
            i = cb2 + 1;
          }
          out.push(exprStr);
          continue;
        }

        out.push(tok.value);
        i++;
        continue;
      }

      // Method call on an object: obj.method(args) -> handle named args inside (...)
      if (
        tok.type === "IDENT" &&
        prevIsDot &&
        i + 1 < tokens.length &&
        tokens[i + 1].type === "OP" &&
        tokens[i + 1].value === "("
      ) {
        const closeParen = findMatching(tokens, i + 1, "(", ")");
        const argStr = translateCallArgList(tokens.slice(i + 2, closeParen), ctx);
        out.push(`${tok.value}(${argStr})`);
        i = closeParen + 1;
        continue;
      }

      // Operators
      if (tok.type === "OP") {
        if (tok.value === "==") out.push("===");
        else if (tok.value === "!=") out.push("!==");
        else out.push(tok.value);
        i++;
        continue;
      }

      out.push(tok.value);
      i++;
    }

    // Join with spaces cleanly (avoiding spaces around '.' and unary/call parens where needed)
    return out.reduce((acc, piece, idx) => {
      if (idx === 0) return piece;
      const prev = out[idx - 1];
      if (piece === "." || prev === "." || piece === "," || piece === ";" || prev === "(" || piece === ")") {
        return acc + piece;
      }
      return acc + " " + piece;
    }, "");
  }

  function translateCallArgList(argTokens, ctx) {
    if (argTokens.length === 0) return "";
    const groups = splitTokenArgs(argTokens);
    const positional = [];
    const named = [];
    for (const grp of groups) {
      if (grp.length === 0) continue;
      if (grp.length >= 3 && grp[0].type === "IDENT" && grp[1].type === "OP" && grp[1].value === "=") {
        const key = grp[0].value;
        const valJs = translateTokens(grp.slice(2), ctx);
        named.push(`${JSON.stringify(key)}: ${valJs}`);
      } else {
        positional.push(translateTokens(grp, ctx));
      }
    }
    if (named.length > 0) {
      positional.push(`{ __pineNamed: true, ${named.join(", ")} }`);
    }
    return positional.join(", ");
  }

  function translateExpr(expr, ctx) {
    const tokens = tokenizeExpr(expr);
    return translateTokens(tokens, ctx);
  }

  // =========================================================================
  // 3. Indentation-Aware Pine Script Block Parser
  // =========================================================================
  function preprocessPineLines(source) {
    const rawLines = source.replace(/\r\n/g, "\n").split("\n");
    const stripped = [];

    for (let idx = 0; idx < rawLines.length; idx++) {
      const raw = rawLines[idx];
      let indent = 0;
      let start = 0;
      while (start < raw.length) {
        if (raw[start] === " ") {
          indent += 1;
          start++;
        } else if (raw[start] === "\t") {
          indent += 4;
          start++;
        } else {
          break;
        }
      }

      let cleaned = "";
      let inStr = null;
      for (let i = start; i < raw.length; i++) {
        const ch = raw[i];
        if (inStr) {
          cleaned += ch;
          if (ch === inStr && raw[i - 1] !== "\\") inStr = null;
          continue;
        }
        if (ch === '"' || ch === "'") {
          inStr = ch;
          cleaned += ch;
          continue;
        }
        if (ch === "/" && raw[i + 1] === "/") break;
        cleaned += ch;
      }

      const trimmed = cleaned.trim();
      if (!trimmed) continue;
      stripped.push({ lineNo: idx + 1, indent, text: trimmed });
    }

    // Join continuation lines (unclosed (), [], trailing binary/ternary/comma operators, or leading continuation tokens)
    const logical = [];
    let pending = null;
    let depth = 0;

    function countDepthDelta(str) {
      let d = 0;
      let inStr = null;
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (inStr) {
          if (ch === inStr && str[i - 1] !== "\\") inStr = null;
          continue;
        }
        if (ch === '"' || ch === "'") {
          inStr = ch;
          continue;
        }
        if (ch === "(" || ch === "[") d++;
        else if (ch === ")" || ch === "]") d--;
      }
      return d;
    }

    function endsWithContinuation(str) {
      if (/=>\s*$/.test(str)) return false; // Function/switch block header
      return /[,+\-*/%?\\]$|\b(?:and|or)\s*$/.test(str) || /(?<!:):$/.test(str);
    }

    for (let i = 0; i < stripped.length; i++) {
      const item = stripped[i];
      if (!pending) {
        pending = { lineNo: item.lineNo, indent: item.indent, text: item.text };
        depth = Math.max(0, countDepthDelta(item.text));
      } else {
        pending.text += " " + item.text;
        depth = Math.max(0, depth + countDepthDelta(item.text));
      }

      const next = stripped[i + 1];
      const nextStartsWithCont =
        next &&
        next.indent > pending.indent &&
        /^[?),.\]]|^(?:\?|:|\+|-|\*|\/|%|and\b|or\b)/.test(next.text) &&
        !/^(?:if|for|while|switch|else)\b/.test(pending.text) &&
        !/=>\s*$/.test(pending.text);

      if (depth === 0 && !endsWithContinuation(pending.text) && !nextStartsWithCont) {
        logical.push(pending);
        pending = null;
      }
    }
    if (pending) logical.push(pending);

    return logical;
  }

  function parseBlock(lines, startIdx, minIndent) {
    const stmts = [];
    let i = startIdx;

    while (i < lines.length && lines[i].indent >= minIndent) {
      const line = lines[i];
      const text = line.text;
      const curIndent = line.indent;

      // 1. User-defined function: [export] [method] name(params) => [inline]
      const fnMatch = text.match(/^(?:export\s+)?(?:method\s+)?([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*=>\s*([\s\S]*)$/);
      if (fnMatch) {
        const name = fnMatch[1];
        const paramsRaw = fnMatch[2].trim();
        const inlineBody = fnMatch[3].trim();
        i++;
        let body;
        if (inlineBody) {
          body = [{ type: "expr_or_stmt", lineNo: line.lineNo, text: inlineBody }];
        } else {
          const child = parseBlock(lines, i, curIndent + 1);
          body = child.stmts;
          i = child.nextIdx;
        }
        stmts.push({ type: "funcdef", lineNo: line.lineNo, name, paramsRaw, body });
        continue;
      }

      // 2. Assignment whose RHS is an indented if / switch expression
      const exprIfMatch = text.match(
        /^((?:(?:var|varip)\s+)?(?:(?:series|simple|const)\s+)?(?:(?:int|float|bool|string|color|line|label|box|table|linefill)\s+)?[a-zA-Z_]\w*)\s*(:?=)\s*if\s+([\s\S]+)$/
      );
      if (exprIfMatch && i + 1 < lines.length && lines[i + 1].indent > curIndent) {
        const lhs = exprIfMatch[1].trim();
        const op = exprIfMatch[2];
        const branches = [];
        let cond = exprIfMatch[3].trim();
        i++;
        const firstChild = parseBlock(lines, i, curIndent + 1);
        branches.push({ cond, body: firstChild.stmts });
        i = firstChild.nextIdx;
        while (i < lines.length && lines[i].indent === curIndent) {
          const elifM = lines[i].text.match(/^else\s+if\s+([\s\S]+)$/);
          if (elifM) {
            i++;
            const c = parseBlock(lines, i, curIndent + 1);
            branches.push({ cond: elifM[1].trim(), body: c.stmts });
            i = c.nextIdx;
            continue;
          }
          if (/^else\s*$/.test(lines[i].text)) {
            i++;
            const c = parseBlock(lines, i, curIndent + 1);
            branches.push({ cond: null, body: c.stmts });
            i = c.nextIdx;
            break;
          }
          break;
        }
        stmts.push({ type: "assign_if", lineNo: line.lineNo, lhs, op, branches });
        continue;
      }

      // 3. if / else if / else block
      const ifMatch = text.match(/^if\s+([\s\S]+)$/);
      if (ifMatch) {
        const branches = [];
        let cond = ifMatch[1].trim();
        i++;
        let body = [];
        if (i < lines.length && lines[i].indent > curIndent) {
          const c = parseBlock(lines, i, curIndent + 1);
          body = c.stmts;
          i = c.nextIdx;
        }
        branches.push({ cond, body });

        while (i < lines.length && lines[i].indent === curIndent) {
          const elifM = lines[i].text.match(/^else\s+if\s+([\s\S]+)$/);
          if (elifM) {
            i++;
            let b = [];
            if (i < lines.length && lines[i].indent > curIndent) {
              const c = parseBlock(lines, i, curIndent + 1);
              b = c.stmts;
              i = c.nextIdx;
            }
            branches.push({ cond: elifM[1].trim(), body: b });
            continue;
          }
          if (/^else\s*$/.test(lines[i].text)) {
            i++;
            let b = [];
            if (i < lines.length && lines[i].indent > curIndent) {
              const c = parseBlock(lines, i, curIndent + 1);
              b = c.stmts;
              i = c.nextIdx;
            }
            branches.push({ cond: null, body: b });
            break;
          }
          break;
        }
        stmts.push({ type: "if", lineNo: line.lineNo, branches });
        continue;
      }

      // 4. for loop: for i = a to b [by s] OR for x in arr OR for [idx, val] in arr
      const forRangeMatch = text.match(/^for\s+([a-zA-Z_]\w*)\s*=\s*([\s\S]+?)\s+to\s+([\s\S]+?)(?:\s+by\s+([\s\S]+))?$/);
      if (forRangeMatch) {
        i++;
        let body = [];
        if (i < lines.length && lines[i].indent > curIndent) {
          const c = parseBlock(lines, i, curIndent + 1);
          body = c.stmts;
          i = c.nextIdx;
        }
        stmts.push({
          type: "for_range",
          lineNo: line.lineNo,
          iterVar: forRangeMatch[1],
          startExpr: forRangeMatch[2].trim(),
          endExpr: forRangeMatch[3].trim(),
          stepExpr: forRangeMatch[4] ? forRangeMatch[4].trim() : null,
          body,
        });
        continue;
      }

      const forInMatch = text.match(/^for\s+(?:\[\s*([a-zA-Z_]\w*)\s*,\s*([a-zA-Z_]\w*)\s*\]|([a-zA-Z_]\w*))\s+in\s+([\s\S]+)$/);
      if (forInMatch) {
        i++;
        let body = [];
        if (i < lines.length && lines[i].indent > curIndent) {
          const c = parseBlock(lines, i, curIndent + 1);
          body = c.stmts;
          i = c.nextIdx;
        }
        stmts.push({
          type: "for_in",
          lineNo: line.lineNo,
          idxVar: forInMatch[1] || null,
          valVar: forInMatch[2] || forInMatch[3],
          iterExpr: forInMatch[4].trim(),
          body,
        });
        continue;
      }

      // 5. while loop
      const whileMatch = text.match(/^while\s+([\s\S]+)$/);
      if (whileMatch) {
        i++;
        let body = [];
        if (i < lines.length && lines[i].indent > curIndent) {
          const c = parseBlock(lines, i, curIndent + 1);
          body = c.stmts;
          i = c.nextIdx;
        }
        stmts.push({ type: "while", lineNo: line.lineNo, cond: whileMatch[1].trim(), body });
        continue;
      }

      // 6. switch [expr]
      const switchAssignMatch = text.match(
        /^((?:(?:var|varip)\s+)?(?:(?:int|float|bool|string|color)\s+)?[a-zA-Z_]\w*)\s*(:?=)\s*switch(?:\s+([\s\S]+))?$/
      );
      const switchMatch = !switchAssignMatch && text.match(/^switch(?:\s+([\s\S]+))?$/);
      if (switchAssignMatch || switchMatch) {
        const target = switchAssignMatch ? { lhs: switchAssignMatch[1].trim(), op: switchAssignMatch[2] } : null;
        const disc = (switchAssignMatch ? switchAssignMatch[3] : switchMatch[1]) || "";
        i++;
        const cases = [];
        if (i < lines.length && lines[i].indent > curIndent) {
          const armIndent = lines[i].indent;
          while (i < lines.length && lines[i].indent >= armIndent) {
            const armText = lines[i].text;
            const armMatch = armText.match(/^([\s\S]*?)\s*=>\s*([\s\S]*)$/);
            if (armMatch) {
              const caseExpr = armMatch[1].trim() || null;
              const inlineRes = armMatch[2].trim();
              const thisIndent = lines[i].indent;
              i++;
              let body;
              if (inlineRes) {
                body = [{ type: "expr_or_stmt", lineNo: lines[i - 1].lineNo, text: inlineRes }];
              } else if (i < lines.length && lines[i].indent > thisIndent) {
                const c = parseBlock(lines, i, thisIndent + 1);
                body = c.stmts;
                i = c.nextIdx;
              } else {
                body = [];
              }
              cases.push({ caseExpr, body });
            } else {
              i++;
            }
          }
        }
        stmts.push({ type: "switch", lineNo: line.lineNo, target, disc: disc.trim() || null, cases });
        continue;
      }

      // 7. Regular statement
      stmts.push({ type: "stmt", lineNo: line.lineNo, text });
      i++;
    }

    return { stmts, nextIdx: i };
  }

  // =========================================================================
  // 4. Pine Runtime (SeriesBuffer, Arrays, Lines, Labels, Boxes, TA, Math, Str)
  // =========================================================================
  class SeriesBuffer {
    constructor(maxBack = 2000) {
      this.maxBack = maxBack;
      this.values = [];
      this.curIndex = 0;
    }
    set(barIdx, val) {
      this.curIndex = barIdx;
      this.values[barIdx] = val;
    }
    get(offset) {
      const off = Math.trunc(Number(offset) || 0);
      if (off < 0) return NaN;
      const idx = this.curIndex - off;
      if (idx < 0 || idx >= this.values.length) return NaN;
      const v = this.values[idx];
      return v === undefined ? NaN : v;
    }
  }

  function bindArgs(rawArgs, paramNames, defaults) {
    let named = null;
    let posCount = rawArgs.length;
    if (posCount > 0) {
      const last = rawArgs[posCount - 1];
      if (last && typeof last === "object" && last.__pineNamed === true) {
        named = last;
        posCount--;
      }
    }
    const result = {};
    for (let i = 0; i < paramNames.length; i++) {
      const name = paramNames[i];
      if (i < posCount) {
        result[name] = rawArgs[i];
      } else if (named && Object.prototype.hasOwnProperty.call(named, name)) {
        result[name] = named[name];
      } else if (defaults && Object.prototype.hasOwnProperty.call(defaults, name)) {
        result[name] = defaults[name];
      } else {
        result[name] = undefined;
      }
    }
    return result;
  }

  function enhancePineArray(arr) {
    if (!Array.isArray(arr) || arr.__pineArr) return arr;
    Object.defineProperty(arr, "__pineArr", { value: true, enumerable: false });
    const methods = {
      get(idx) {
        const i = Math.trunc(Number(idx));
        const ri = i < 0 ? this.length + i : i;
        return ri >= 0 && ri < this.length ? this[ri] : NaN;
      },
      set(idx, val) {
        const i = Math.trunc(Number(idx));
        const ri = i < 0 ? this.length + i : i;
        if (ri >= 0 && ri < this.length) this[ri] = val;
      },
      size() {
        return this.length;
      },
      clear() {
        this.length = 0;
      },
      first() {
        return this.length > 0 ? this[0] : NaN;
      },
      last() {
        return this.length > 0 ? this[this.length - 1] : NaN;
      },
      copy() {
        return enhancePineArray(this.slice());
      },
      insert(idx, val) {
        const i = clamp(Math.trunc(Number(idx)), 0, this.length);
        this.splice(i, 0, val);
      },
      remove(idx) {
        const i = Math.trunc(Number(idx));
        const ri = i < 0 ? this.length + i : i;
        return ri >= 0 && ri < this.length ? this.splice(ri, 1)[0] : NaN;
      },
      sum() {
        let s = 0;
        for (const v of this) if (Number.isFinite(Number(v))) s += Number(v);
        return s;
      },
      avg() {
        return this.length ? this.sum() / this.length : NaN;
      },
      min() {
        let m = Infinity;
        for (const v of this) {
          const n = Number(v);
          if (Number.isFinite(n) && n < m) m = n;
        }
        return m === Infinity ? NaN : m;
      },
      max() {
        let m = -Infinity;
        for (const v of this) {
          const n = Number(v);
          if (Number.isFinite(n) && n > m) m = n;
        }
        return m === -Infinity ? NaN : m;
      },
      stdev() {
        if (!this.length) return NaN;
        const mean = this.avg();
        let s = 0;
        for (const v of this) s += (Number(v) - mean) ** 2;
        return Math.sqrt(s / this.length);
      },
      variance() {
        if (!this.length) return NaN;
        const mean = this.avg();
        let s = 0;
        for (const v of this) s += (Number(v) - mean) ** 2;
        return s / this.length;
      },
      median() {
        if (!this.length) return NaN;
        const sorted = this.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
        if (!sorted.length) return NaN;
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      },
      indexof(val) {
        return this.indexOf(val);
      },
      lastindexof(val) {
        return this.lastIndexOf(val);
      },
    };
    for (const [k, fn] of Object.entries(methods)) {
      if (!(k in arr)) Object.defineProperty(arr, k, { value: fn, enumerable: false, writable: true });
    }
    return arr;
  }

  function createPineState(maxBarsBack, maxLines, maxLabels, maxBoxes) {
    return {
      vars: Object.create(null),
      varInit: Object.create(null),
      series: Object.create(null),
      barTimes: new Map(), // barIdx -> timestampMs
      barOHLC: new Map(),  // barIdx -> { o, h, l, c }
      lines: [],
      labels: [],
      boxes: [],
      linefills: [],
      tables: [],
      bgcolors: new Map(), // barIdx -> cssColor
      nextObjId: 1,
      lastBarIdx: -1,
      maxBarsBack: Math.max(500, maxBarsBack || 1000),
      maxLines: Math.min(Math.max(maxLines || 500, 50), 1000),
      maxLabels: Math.min(Math.max(maxLabels || 500, 50), 1000),
      maxBoxes: Math.min(Math.max(maxBoxes || 500, 50), 500),
    };
  }

  function makeLineObj(state, barIdx, opts) {
    const obj = {
      __type: "line",
      id: state.nextObjId++,
      createdBar: barIdx,
      deleted: false,
      x1: opts.x1,
      y1: opts.y1,
      x2: opts.x2,
      y2: opts.y2,
      xloc: opts.xloc || "bar_index",
      extend: opts.extend || "none",
      color: opts.color || "#2962FF",
      style: opts.style || "solid",
      width: Number(opts.width) || 1,
      set_xy1(x, y) { this.x1 = x; this.y1 = y; return this; },
      set_xy2(x, y) { this.x2 = x; this.y2 = y; return this; },
      set_x1(x) { this.x1 = x; return this; },
      set_y1(y) { this.y1 = y; return this; },
      set_x2(x) { this.x2 = x; return this; },
      set_y2(y) { this.y2 = y; return this; },
      set_color(c) { this.color = c; return this; },
      set_width(w) { this.width = Number(w) || 1; return this; },
      set_style(s) { this.style = s; return this; },
      set_extend(e) { this.extend = e; return this; },
      set_xloc(x1, x2, xloc) { this.x1 = x1; this.x2 = x2; if (xloc) this.xloc = xloc; return this; },
      get_x1() { return this.x1; },
      get_y1() { return this.y1; },
      get_x2() { return this.x2; },
      get_y2() { return this.y2; },
      delete() { this.deleted = true; },
      copy() { return makeLineObj(state, barIdx, { ...this }); },
    };
    state.lines.push(obj);
    if (state.lines.length > state.maxLines * 2) {
      const alive = state.lines.filter((l) => !l.deleted);
      state.lines = alive.slice(-state.maxLines);
    }
    return obj;
  }

  function makeLabelObj(state, barIdx, opts) {
    const obj = {
      __type: "label",
      id: state.nextObjId++,
      createdBar: barIdx,
      createdOnLastBar: Boolean(state.inLastBar),
      deleted: false,
      x: opts.x,
      y: opts.y,
      text: opts.text !== undefined && opts.text !== null ? String(opts.text) : "",
      xloc: opts.xloc || "bar_index",
      yloc: opts.yloc || "price",
      color: opts.color !== undefined ? opts.color : "#2962FF",
      style: opts.style || "label_down",
      textcolor: opts.textcolor || "#FFFFFF",
      size: opts.size || "normal",
      textalign: opts.textalign || "center",
      tooltip: opts.tooltip || "",
      set_xy(x, y) { this.x = x; this.y = y; return this; },
      set_x(x) { this.x = x; return this; },
      set_y(y) { this.y = y; return this; },
      set_text(t) { this.text = t !== undefined && t !== null ? String(t) : ""; return this; },
      set_color(c) { this.color = c; return this; },
      set_textcolor(c) { this.textcolor = c; return this; },
      set_style(s) { this.style = s; return this; },
      set_size(s) { this.size = s; return this; },
      set_textalign(a) { this.textalign = a; return this; },
      set_yloc(y) { this.yloc = y; return this; },
      set_xloc(x, xloc) { this.x = x; if (xloc) this.xloc = xloc; return this; },
      set_tooltip(t) { this.tooltip = t || ""; return this; },
      get_x() { return this.x; },
      get_y() { return this.y; },
      get_text() { return this.text; },
      delete() { this.deleted = true; },
      copy() { return makeLabelObj(state, barIdx, { ...this }); },
    };
    state.labels.push(obj);
    if (state.labels.length > state.maxLabels * 2) {
      const alive = state.labels.filter((l) => !l.deleted);
      state.labels = alive.slice(-state.maxLabels);
    }
    return obj;
  }

  function makeBoxObj(state, barIdx, opts) {
    const obj = {
      __type: "box",
      id: state.nextObjId++,
      createdBar: barIdx,
      deleted: false,
      left: opts.left,
      top: opts.top,
      right: opts.right,
      bottom: opts.bottom,
      border_color: opts.border_color || "#2962FF",
      border_width: Number(opts.border_width) || 1,
      border_style: opts.border_style || "solid",
      extend: opts.extend || "none",
      xloc: opts.xloc || "bar_index",
      bgcolor: opts.bgcolor || "rgba(41, 98, 255, 0.2)",
      text: opts.text || "",
      text_color: opts.text_color || "#FFFFFF",
      text_size: opts.text_size || "normal",
      set_left(v) { this.left = v; return this; },
      set_right(v) { this.right = v; return this; },
      set_top(v) { this.top = v; return this; },
      set_bottom(v) { this.bottom = v; return this; },
      set_lefttop(l, t) { this.left = l; this.top = t; return this; },
      set_rightbottom(r, b) { this.right = r; this.bottom = b; return this; },
      set_bgcolor(c) { this.bgcolor = c; return this; },
      set_border_color(c) { this.border_color = c; return this; },
      set_border_width(w) { this.border_width = Number(w) || 1; return this; },
      set_text(t) { this.text = t || ""; return this; },
      set_text_color(c) { this.text_color = c; return this; },
      get_left() { return this.left; },
      get_right() { return this.right; },
      get_top() { return this.top; },
      get_bottom() { return this.bottom; },
      delete() { this.deleted = true; },
      copy() { return makeBoxObj(state, barIdx, { ...this }); },
    };
    state.boxes.push(obj);
    if (state.boxes.length > state.maxBoxes * 2) {
      const alive = state.boxes.filter((b) => !b.deleted);
      state.boxes = alive.slice(-state.maxBoxes);
    }
    return obj;
  }

  function createPineRuntime(ctx, inputFn, PineJS, state, barIdx) {
    const Std = PineJS.Std;
    const color = createColorNamespace();

    function getSeries(slotId) {
      let buf = state.series[slotId];
      if (!buf) {
        buf = new SeriesBuffer(state.maxBarsBack);
        state.series[slotId] = buf;
      }
      return buf;
    }

    function recordSeries(slotId, val) {
      const buf = getSeries(slotId);
      buf.set(barIdx, val);
      return buf;
    }

    function asSeries(val) {
      if (val && typeof val === "object" && typeof val.get === "function") {
        // If it's our SeriesBuffer, convert current value into ctx.new_var for PineJS.Std
        if (val instanceof SeriesBuffer) {
          return ctx.new_var(Number(val.get(0)));
        }
        return val;
      }
      if (typeof val === "boolean") return ctx.new_var(val ? 1 : 0);
      return ctx.new_var(Number(val));
    }

    function asNum(val) {
      if (val === null || val === undefined) return NaN;
      if (val && typeof val === "object" && typeof val.get === "function") {
        return Number(val.get(0));
      }
      if (typeof val === "boolean") return val ? 1 : 0;
      return Number(val);
    }

    function hist(target, offset) {
      const n = Math.trunc(asNum(offset));
      if (!Number.isFinite(n) || n < 0) return NaN;
      if (target instanceof SeriesBuffer) return target.get(n);
      if (target && typeof target === "object" && typeof target.get === "function") return target.get(n);
      if (Array.isArray(target)) return n < target.length ? target[n] : NaN;
      const s = ctx.new_var(Number(target));
      return s.get(n);
    }

    const ta = {
      sma(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.sma(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      ema(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.ema(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      rma(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.rma(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      wma(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.wma(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      vwma(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.vwma(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      swma(...args) {
        const a = bindArgs(args, ["source"]);
        return Std.swma(asSeries(a.source), ctx);
      },
      hma(...args) {
        const a = bindArgs(args, ["source", "length"]);
        const l = Math.max(1, Math.round(asNum(a.length)));
        const half = Math.max(1, Math.floor(l / 2));
        const sqrtL = Math.max(1, Math.round(Math.sqrt(l)));
        const s1 = asSeries(a.source);
        const s2 = asSeries(asNum(a.source));
        const diff = 2 * Std.wma(s1, half, ctx) - Std.wma(s2, l, ctx);
        return Std.wma(ctx.new_var(diff), sqrtL, ctx);
      },
      rsi(...args) {
        const a = bindArgs(args, ["source", "length"]);
        const l = Math.max(1, Math.round(asNum(a.length)));
        const s = asSeries(a.source);
        const ch = Std.change(s);
        const up = ctx.new_var(Std.max(ch, 0));
        const dn = ctx.new_var(-Std.min(ch, 0));
        const rUp = Std.rma(up, l, ctx);
        const rDn = Std.rma(dn, l, ctx);
        return Std.eq(rDn, 0) ? 100 : Std.eq(rUp, 0) ? 0 : 100 - 100 / (1 + rUp / rDn);
      },
      atr(...args) {
        const a = bindArgs(args, ["length"]);
        return Std.atr(Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      tr(...args) {
        const a = bindArgs(args, ["handle_na"]);
        return Std.tr(a.handle_na ? 1 : 0, ctx);
      },
      stdev(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.stdev(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      variance(...args) {
        const sd = ta.stdev(...args);
        return sd * sd;
      },
      dev(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.dev(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      highest(...args) {
        const a = bindArgs(args, ["source", "length"]);
        if (a.length === undefined) {
          return Std.highest(ctx.new_var(Std.high(ctx)), Math.max(1, Math.round(asNum(a.source))), ctx);
        }
        return Std.highest(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      lowest(...args) {
        const a = bindArgs(args, ["source", "length"]);
        if (a.length === undefined) {
          return Std.lowest(ctx.new_var(Std.low(ctx)), Math.max(1, Math.round(asNum(a.source))), ctx);
        }
        return Std.lowest(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      highestbars(...args) {
        const a = bindArgs(args, ["source", "length"]);
        if (a.length === undefined) {
          return Std.highestbars(ctx.new_var(Std.high(ctx)), Math.max(1, Math.round(asNum(a.source))), ctx);
        }
        return Std.highestbars(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      lowestbars(...args) {
        const a = bindArgs(args, ["source", "length"]);
        if (a.length === undefined) {
          return Std.lowestbars(ctx.new_var(Std.low(ctx)), Math.max(1, Math.round(asNum(a.source))), ctx);
        }
        return Std.lowestbars(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      change(...args) {
        const a = bindArgs(args, ["source", "length"]);
        const s = asSeries(a.source);
        if (a.length === undefined) return Std.change(s);
        const l = Math.max(1, Math.round(asNum(a.length)));
        const cur = s.get(0);
        const prev = s.get(l);
        return cur - prev;
      },
      mom(...args) {
        const a = bindArgs(args, ["source", "length"]);
        const s = asSeries(a.source);
        const l = Math.max(1, Math.round(asNum(a.length)));
        const cur = s.get(0);
        const prev = s.get(l);
        return cur - prev;
      },
      roc(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.roc(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))));
      },
      cci(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.cci(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      stoch(...args) {
        const a = bindArgs(args, ["source", "high", "low", "length"]);
        return Std.stoch(asSeries(a.source), asSeries(a.high), asSeries(a.low), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      cum(...args) {
        const a = bindArgs(args, ["source"]);
        return Std.cum(asNum(a.source), ctx);
      },
      sum(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Std.sum(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), ctx);
      },
      linreg(...args) {
        const a = bindArgs(args, ["source", "length", "offset"]);
        return Std.linreg(asSeries(a.source), Math.max(1, Math.round(asNum(a.length))), Math.round(asNum(a.offset || 0)));
      },
      sar(...args) {
        const a = bindArgs(args, ["start", "inc", "max"]);
        return Std.sar(asNum(a.start), asNum(a.inc), asNum(a.max), ctx);
      },
      crossover(...args) {
        const a = bindArgs(args, ["source1", "source2"]);
        const sa = asSeries(a.source1);
        const sb = asSeries(a.source2);
        // Always read .get(1) unconditionally so PineJS allocates depth >= 2 on its probe pass.
        const a0 = sa.get(0), a1 = sa.get(1);
        const b0 = sb.get(0), b1 = sb.get(1);
        return a0 > b0 && a1 <= b1;
      },
      crossunder(...args) {
        const a = bindArgs(args, ["source1", "source2"]);
        const sa = asSeries(a.source1);
        const sb = asSeries(a.source2);
        const a0 = sa.get(0), a1 = sa.get(1);
        const b0 = sb.get(0), b1 = sb.get(1);
        return a0 < b0 && a1 >= b1;
      },
      cross(...args) {
        const a = bindArgs(args, ["source1", "source2"]);
        return Std.cross(asNum(a.source1), asNum(a.source2), ctx);
      },
      rising(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Boolean(Std.rising(asSeries(a.source), Math.max(1, Math.round(asNum(a.length)))));
      },
      falling(...args) {
        const a = bindArgs(args, ["source", "length"]);
        return Boolean(Std.falling(asSeries(a.source), Math.max(1, Math.round(asNum(a.length)))));
      },
      macd(...args) {
        const a = bindArgs(args, ["source", "fastlen", "slowlen", "siglen"]);
        const s1 = asSeries(a.source);
        const s2 = asSeries(asNum(a.source));
        const fast = Std.ema(s1, Math.max(1, Math.round(asNum(a.fastlen))), ctx);
        const slow = Std.ema(s2, Math.max(1, Math.round(asNum(a.slowlen))), ctx);
        const macdLine = fast - slow;
        const macdSeries = ctx.new_var(macdLine);
        const signalLine = Std.ema(macdSeries, Math.max(1, Math.round(asNum(a.siglen))), ctx);
        return [macdLine, signalLine, macdLine - signalLine];
      },
      bb(...args) {
        const a = bindArgs(args, ["series", "length", "mult"]);
        const l = Math.max(1, Math.round(asNum(a.length)));
        const m = asNum(a.mult);
        const s1 = asSeries(a.series);
        const s2 = asSeries(asNum(a.series));
        const basis = Std.sma(s1, l, ctx);
        const dev = m * Std.stdev(s2, l, ctx);
        return [basis, basis + dev, basis - dev];
      },
      bbw(...args) {
        const [basis, upper, lower] = ta.bb(...args);
        return basis ? (upper - lower) / basis : NaN;
      },
      kc(...args) {
        const a = bindArgs(args, ["series", "length", "mult", "useTrueRange"], { useTrueRange: true });
        const l = Math.max(1, Math.round(asNum(a.length)));
        const m = asNum(a.mult);
        const basis = Std.ema(asSeries(a.series), l, ctx);
        const rng = a.useTrueRange ? Std.atr(l, ctx) : Std.rma(ctx.new_var(Std.high(ctx) - Std.low(ctx)), l, ctx);
        return [basis, basis + rng * m, basis - rng * m];
      },
      pivothigh(...args) {
        let src, lb, rb;
        if (args.length === 2 || (args.length === 3 && args[2]?.__pineNamed)) {
          const a = bindArgs(args, ["leftbars", "rightbars"]);
          src = asSeries(Std.high(ctx));
          lb = Math.max(0, Math.round(asNum(a.leftbars)));
          rb = Math.max(0, Math.round(asNum(a.rightbars)));
        } else {
          const a = bindArgs(args, ["source", "leftbars", "rightbars"]);
          src = asSeries(a.source);
          lb = Math.max(0, Math.round(asNum(a.leftbars)));
          rb = Math.max(0, Math.round(asNum(a.rightbars)));
        }
        const cand = src.get(rb);
        if (!Number.isFinite(cand)) return NaN;
        for (let k = 1; k <= lb; k++) if (src.get(rb + k) > cand) return NaN;
        for (let k = 0; k < rb; k++) if (src.get(k) >= cand) return NaN;
        return cand;
      },
      pivotlow(...args) {
        let src, lb, rb;
        if (args.length === 2 || (args.length === 3 && args[2]?.__pineNamed)) {
          const a = bindArgs(args, ["leftbars", "rightbars"]);
          src = asSeries(Std.low(ctx));
          lb = Math.max(0, Math.round(asNum(a.leftbars)));
          rb = Math.max(0, Math.round(asNum(a.rightbars)));
        } else {
          const a = bindArgs(args, ["source", "leftbars", "rightbars"]);
          src = asSeries(a.source);
          lb = Math.max(0, Math.round(asNum(a.leftbars)));
          rb = Math.max(0, Math.round(asNum(a.rightbars)));
        }
        const cand = src.get(rb);
        if (!Number.isFinite(cand)) return NaN;
        for (let k = 1; k <= lb; k++) if (src.get(rb + k) < cand) return NaN;
        for (let k = 0; k < rb; k++) if (src.get(k) <= cand) return NaN;
        return cand;
      },
      valuewhen(...args) {
        const a = bindArgs(args, ["condition", "source", "occurrence"], { occurrence: 0 });
        return Std.valuewhen(a.condition ? 1 : 0, asNum(a.source), Math.max(0, Math.round(asNum(a.occurrence))), ctx);
      },
      barssince(...args) {
        const a = bindArgs(args, ["condition"]);
        return Std.barssince(a.condition ? 1 : 0, ctx);
      },
      supertrend(...args) {
        const a = bindArgs(args, ["factor", "atrPeriod"]);
        const factor = asNum(a.factor);
        const period = Math.max(1, Math.round(asNum(a.atrPeriod)));
        const atrVal = Std.atr(period, ctx);
        const hl2Val = (Std.high(ctx) + Std.low(ctx)) / 2;
        let upperBand = hl2Val + factor * atrVal;
        let lowerBand = hl2Val - factor * atrVal;
        const c = Std.close(ctx);
        const stKey = `__st_${factor}_${period}`;
        const prev = state.vars[stKey];
        let dir = 1;
        if (prev && barIdx > 0) {
          if (!(lowerBand > prev.lowerBand || prev.close < prev.lowerBand)) lowerBand = prev.lowerBand;
          if (!(upperBand < prev.upperBand || prev.close > prev.upperBand)) upperBand = prev.upperBand;
          if (Number.isNaN(prev.atr)) dir = 1;
          else if (prev.st === prev.upperBand) dir = c > upperBand ? -1 : 1;
          else dir = c < lowerBand ? 1 : -1;
        }
        const st = dir === -1 ? lowerBand : upperBand;
        state.vars[stKey] = { upperBand, lowerBand, st, dir, close: c, atr: atrVal };
        return [st, dir];
      },
      vwap(...args) {
        const a = bindArgs(args, ["source"]);
        const src = a.source !== undefined ? asNum(a.source) : Std.hlc3(ctx);
        const vol = Std.volume(ctx);
        const pv = Std.cum(src * vol, ctx);
        const v = Std.cum(vol, ctx);
        return v ? pv / v : src;
      },
    };

    const math = {
      pi: Math.PI,
      e: Math.E,
      phi: 1.618033988749895,
      rphi: 0.6180339887498949,
      abs: (x) => Math.abs(asNum(x)),
      acos: (x) => Math.acos(asNum(x)),
      asin: (x) => Math.asin(asNum(x)),
      atan: (x) => Math.atan(asNum(x)),
      cos: (x) => Math.cos(asNum(x)),
      sin: (x) => Math.sin(asNum(x)),
      tan: (x) => Math.tan(asNum(x)),
      todegrees: (x) => (asNum(x) * 180) / Math.PI,
      toradians: (x) => (asNum(x) * Math.PI) / 180,
      max: (...args) => Math.max(...args.map(asNum)),
      min: (...args) => Math.min(...args.map(asNum)),
      sqrt: (x) => Math.sqrt(asNum(x)),
      log: (x) => Math.log(asNum(x)),
      log10: (x) => Math.log10(asNum(x)),
      exp: (x) => Math.exp(asNum(x)),
      pow: (a, b) => Math.pow(asNum(a), asNum(b)),
      round(x, precision) {
        const v = asNum(x);
        if (precision === undefined) return Math.round(v);
        const f = Math.pow(10, Math.round(asNum(precision)));
        return Math.round(v * f) / f;
      },
      round_to_mintick(x) {
        const mt = (ctx && ctx.symbol && ctx.symbol.minTick) || 0.01;
        return Math.round(asNum(x) / mt) * mt;
      },
      floor: (x) => Math.floor(asNum(x)),
      ceil: (x) => Math.ceil(asNum(x)),
      sign: (x) => Math.sign(asNum(x)),
      avg: (...args) => args.reduce((acc, v) => acc + asNum(v), 0) / (args.length || 1),
      sum: (src, len) => ta.sum(src, len),
      random: (lo = 0, hi = 1) => asNum(lo) + Math.random() * (asNum(hi) - asNum(lo)),
    };

    const str = {
      tostring(val, fmt) {
        if (val === undefined || val === null || Number.isNaN(val)) return "NaN";
        if (typeof val === "number" && fmt) {
          if (fmt === "#.##" || fmt === "0.00") return val.toFixed(2);
          if (fmt === "#.#") return val.toFixed(1);
          if (fmt === "#") return String(Math.round(val));
          const decM = String(fmt).match(/\.([#0]+)/);
          if (decM) return val.toFixed(decM[1].length);
        }
        return String(val);
      },
      tonumber: (s) => Number(s),
      length: (s) => String(s || "").length,
      contains: (s, sub) => String(s || "").includes(String(sub || "")),
      startswith: (s, sub) => String(s || "").startsWith(String(sub || "")),
      endswith: (s, sub) => String(s || "").endsWith(String(sub || "")),
      pos: (s, sub) => String(s || "").indexOf(String(sub || "")),
      substring: (s, a, b) => String(s || "").substring(asNum(a), b === undefined ? undefined : asNum(b)),
      replace: (s, t, r) => String(s || "").replace(String(t), String(r)),
      replace_all: (s, t, r) => String(s || "").split(String(t)).join(String(r)),
      lower: (s) => String(s || "").toLowerCase(),
      upper: (s) => String(s || "").toUpperCase(),
      trim: (s) => String(s || "").trim(),
      split: (s, sep) => enhancePineArray(String(s || "").split(String(sep))),
      format(fmt, ...args) {
        return String(fmt || "").replace(/\{(\d+)(?:,[^}]*)?\}/g, (_, idx) => {
          const v = args[Number(idx)];
          return v === undefined ? "" : String(v);
        });
      },
    };

    function makeNewArray(sizeArg, initVal) {
      const sz = Math.max(0, Math.trunc(asNum(sizeArg || 0)));
      const arr = new Array(sz);
      for (let k = 0; k < sz; k++) arr[k] = initVal;
      return enhancePineArray(arr);
    }

    const array = {
      new: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: NaN });
        return makeNewArray(a.size, a.initial_value);
      },
      new_float: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: NaN });
        return makeNewArray(a.size, a.initial_value);
      },
      new_int: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: NaN });
        return makeNewArray(a.size, a.initial_value);
      },
      new_bool: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: false });
        return makeNewArray(a.size, a.initial_value);
      },
      new_string: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: "" });
        return makeNewArray(a.size, a.initial_value);
      },
      new_color: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: null });
        return makeNewArray(a.size, a.initial_value);
      },
      new_line: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: null });
        return makeNewArray(a.size, a.initial_value);
      },
      new_label: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: null });
        return makeNewArray(a.size, a.initial_value);
      },
      new_box: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: null });
        return makeNewArray(a.size, a.initial_value);
      },
      new_linefill: (...args) => {
        const a = bindArgs(args, ["size", "initial_value"], { size: 0, initial_value: null });
        return makeNewArray(a.size, a.initial_value);
      },
      from: (...items) => enhancePineArray(items.slice()),
      push: (arr, val) => { if (arr) arr.push(val); return val; },
      pop: (arr) => (arr && arr.length ? arr.pop() : NaN),
      shift: (arr) => (arr && arr.length ? arr.shift() : NaN),
      unshift: (arr, val) => { if (arr) arr.unshift(val); },
      get: (arr, idx) => {
        if (!arr || !arr.length) return NaN;
        const i = Math.trunc(asNum(idx));
        const ri = i < 0 ? arr.length + i : i;
        return ri >= 0 && ri < arr.length ? arr[ri] : NaN;
      },
      set: (arr, idx, val) => {
        if (!arr || !arr.length) return;
        const i = Math.trunc(asNum(idx));
        const ri = i < 0 ? arr.length + i : i;
        if (ri >= 0 && ri < arr.length) arr[ri] = val;
      },
      size: (arr) => (arr ? arr.length : 0),
      clear: (arr) => { if (arr) arr.length = 0; },
      copy: (arr) => enhancePineArray(arr ? arr.slice() : []),
      slice: (arr, a, b) => enhancePineArray(arr ? arr.slice(Math.trunc(asNum(a)), Math.trunc(asNum(b))) : []),
      concat: (a, b) => { if (a && b) a.push(...b); return a; },
      insert: (arr, idx, val) => { if (arr) arr.splice(clamp(Math.trunc(asNum(idx)), 0, arr.length), 0, val); },
      remove: (arr, idx) => {
        if (!arr || !arr.length) return NaN;
        const i = Math.trunc(asNum(idx));
        const ri = i < 0 ? arr.length + i : i;
        return ri >= 0 && ri < arr.length ? arr.splice(ri, 1)[0] : NaN;
      },
      includes: (arr, val) => (arr ? arr.includes(val) : false),
      indexof: (arr, val) => (arr ? arr.indexOf(val) : -1),
      lastindexof: (arr, val) => (arr ? arr.lastIndexOf(val) : -1),
      reverse: (arr) => { if (arr) arr.reverse(); },
      sort: (arr, ord) => {
        if (!arr) return;
        const desc = ord === "descending";
        arr.sort((x, y) => (desc ? y - x : x - y));
      },
      fill: (arr, val, a = 0, b) => {
        if (arr) arr.fill(val, Math.trunc(asNum(a)), b === undefined ? arr.length : Math.trunc(asNum(b)));
      },
      join: (arr, sep = ",") => (arr ? arr.join(String(sep)) : ""),
      first: (arr) => (arr && arr.length ? arr[0] : NaN),
      last: (arr) => (arr && arr.length ? arr[arr.length - 1] : NaN),
      sum: (arr) => (arr ? enhancePineArray(arr).sum() : NaN),
      avg: (arr) => (arr ? enhancePineArray(arr).avg() : NaN),
      min: (arr) => (arr ? enhancePineArray(arr).min() : NaN),
      max: (arr) => (arr ? enhancePineArray(arr).max() : NaN),
      stdev: (arr) => (arr ? enhancePineArray(arr).stdev() : NaN),
      variance: (arr) => (arr ? enhancePineArray(arr).variance() : NaN),
      median: (arr) => (arr ? enhancePineArray(arr).median() : NaN),
    };

    const line = {
      style_solid: "solid",
      style_dotted: "dotted",
      style_dashed: "dashed",
      style_arrow_left: "arrow_left",
      style_arrow_right: "arrow_right",
      style_arrow_both: "arrow_both",
      get all() { return enhancePineArray(state.lines.filter((l) => !l.deleted)); },
      new(...args) {
        const a = bindArgs(
          args,
          ["x1", "y1", "x2", "y2", "xloc", "extend", "color", "style", "width"],
          { xloc: "bar_index", extend: "none", color: "#2962FF", style: "solid", width: 1 }
        );
        return makeLineObj(state, barIdx, a);
      },
      set_xy1: (l, x, y) => l && l.set_xy1 && l.set_xy1(x, y),
      set_xy2: (l, x, y) => l && l.set_xy2 && l.set_xy2(x, y),
      set_x1: (l, x) => l && l.set_x1 && l.set_x1(x),
      set_y1: (l, y) => l && l.set_y1 && l.set_y1(y),
      set_x2: (l, x) => l && l.set_x2 && l.set_x2(x),
      set_y2: (l, y) => l && l.set_y2 && l.set_y2(y),
      set_color: (l, c) => l && l.set_color && l.set_color(c),
      set_width: (l, w) => l && l.set_width && l.set_width(w),
      set_style: (l, s) => l && l.set_style && l.set_style(s),
      set_extend: (l, e) => l && l.set_extend && l.set_extend(e),
      set_xloc: (l, x1, x2, xloc) => l && l.set_xloc && l.set_xloc(x1, x2, xloc),
      get_x1: (l) => (l && l.get_x1 ? l.get_x1() : NaN),
      get_y1: (l) => (l && l.get_y1 ? l.get_y1() : NaN),
      get_x2: (l) => (l && l.get_x2 ? l.get_x2() : NaN),
      get_y2: (l) => (l && l.get_y2 ? l.get_y2() : NaN),
      delete: (l) => l && l.delete && l.delete(),
      copy: (l) => (l && l.copy ? l.copy() : null),
    };

    const label = {
      style_none: "none",
      style_xcross: "xcross",
      style_cross: "cross",
      style_triangleup: "triangleup",
      style_triangledown: "triangledown",
      style_flag: "flag",
      style_circle: "circle",
      style_arrowup: "arrowup",
      style_arrowdown: "arrowdown",
      style_label_up: "label_up",
      style_label_down: "label_down",
      style_label_left: "label_left",
      style_label_right: "label_right",
      style_label_lower_left: "label_lower_left",
      style_label_lower_right: "label_lower_right",
      style_label_upper_left: "label_upper_left",
      style_label_upper_right: "label_upper_right",
      style_label_center: "label_center",
      style_square: "square",
      style_diamond: "diamond",
      get all() { return enhancePineArray(state.labels.filter((l) => !l.deleted)); },
      new(...args) {
        const a = bindArgs(
          args,
          ["x", "y", "text", "xloc", "yloc", "color", "style", "textcolor", "size", "textalign", "tooltip"],
          { xloc: "bar_index", yloc: "price", color: "#2962FF", style: "label_down", textcolor: "#FFFFFF", size: "normal", textalign: "center", tooltip: "" }
        );
        return makeLabelObj(state, barIdx, a);
      },
      set_xy: (l, x, y) => l && l.set_xy && l.set_xy(x, y),
      set_x: (l, x) => l && l.set_x && l.set_x(x),
      set_y: (l, y) => l && l.set_y && l.set_y(y),
      set_text: (l, t) => l && l.set_text && l.set_text(t),
      set_color: (l, c) => l && l.set_color && l.set_color(c),
      set_textcolor: (l, c) => l && l.set_textcolor && l.set_textcolor(c),
      set_style: (l, s) => l && l.set_style && l.set_style(s),
      set_size: (l, s) => l && l.set_size && l.set_size(s),
      set_textalign: (l, a) => l && l.set_textalign && l.set_textalign(a),
      set_yloc: (l, y) => l && l.set_yloc && l.set_yloc(y),
      set_xloc: (l, x, xloc) => l && l.set_xloc && l.set_xloc(x, xloc),
      set_tooltip: (l, t) => l && l.set_tooltip && l.set_tooltip(t),
      get_x: (l) => (l && l.get_x ? l.get_x() : NaN),
      get_y: (l) => (l && l.get_y ? l.get_y() : NaN),
      get_text: (l) => (l && l.get_text ? l.get_text() : ""),
      delete: (l) => l && l.delete && l.delete(),
      copy: (l) => (l && l.copy ? l.copy() : null),
    };

    const box = {
      get all() { return enhancePineArray(state.boxes.filter((b) => !b.deleted)); },
      new(...args) {
        const a = bindArgs(
          args,
          ["left", "top", "right", "bottom", "border_color", "border_width", "border_style", "extend", "xloc", "bgcolor", "text", "text_size", "text_color"],
          { border_color: "#2962FF", border_width: 1, border_style: "solid", extend: "none", xloc: "bar_index", bgcolor: "rgba(41,98,255,0.2)", text: "", text_size: "normal", text_color: "#FFFFFF" }
        );
        return makeBoxObj(state, barIdx, a);
      },
      set_left: (b, v) => b && b.set_left && b.set_left(v),
      set_right: (b, v) => b && b.set_right && b.set_right(v),
      set_top: (b, v) => b && b.set_top && b.set_top(v),
      set_bottom: (b, v) => b && b.set_bottom && b.set_bottom(v),
      set_lefttop: (b, l, t) => b && b.set_lefttop && b.set_lefttop(l, t),
      set_rightbottom: (b, r, bt) => b && b.set_rightbottom && b.set_rightbottom(r, bt),
      set_bgcolor: (b, c) => b && b.set_bgcolor && b.set_bgcolor(c),
      set_border_color: (b, c) => b && b.set_border_color && b.set_border_color(c),
      set_border_width: (b, w) => b && b.set_border_width && b.set_border_width(w),
      set_text: (b, t) => b && b.set_text && b.set_text(t),
      set_text_color: (b, c) => b && b.set_text_color && b.set_text_color(c),
      get_left: (b) => (b && b.get_left ? b.get_left() : NaN),
      get_right: (b) => (b && b.get_right ? b.get_right() : NaN),
      get_top: (b) => (b && b.get_top ? b.get_top() : NaN),
      get_bottom: (b) => (b && b.get_bottom ? b.get_bottom() : NaN),
      delete: (b) => b && b.delete && b.delete(),
      copy: (b) => (b && b.copy ? b.copy() : null),
    };

    const linefill = {
      new(...args) {
        const a = bindArgs(args, ["line1", "line2", "color"], { color: "rgba(41,98,255,0.18)" });
        const obj = { __type: "linefill", id: state.nextObjId++, createdBar: barIdx, deleted: false, line1: a.line1, line2: a.line2, color: a.color };
        state.linefills.push(obj);
        return obj;
      },
      set_color: (lf, c) => { if (lf) lf.color = c; },
      delete: (lf) => { if (lf) lf.deleted = true; },
    };

    function makeTableCell(overrides = {}) {
      return {
        text: "",
        text_color: "#D1D4DC",
        bgcolor: "rgba(30, 34, 45, 0.88)",
        text_size: "normal",
        text_halign: "center",
        text_valign: "center",
        width: 0,
        height: 0,
        tooltip: "",
        ...overrides,
      };
    }

    function ensureTableCell(tbl, col, row) {
      if (!tbl || !tbl.cells) return null;
      const c = Math.trunc(asNum(col));
      const r = Math.trunc(asNum(row));
      if (!Number.isFinite(c) || !Number.isFinite(r) || c < 0 || r < 0) return null;
      if (r >= tbl.rows) tbl.rows = r + 1;
      if (c >= tbl.columns) tbl.columns = c + 1;
      const key = `${r}:${c}`;
      if (!tbl.cells[key]) tbl.cells[key] = makeTableCell({ bgcolor: tbl.bgcolor });
      return tbl.cells[key];
    }

    const table = {
      get all() { return enhancePineArray(state.tables.filter((t) => !t.deleted)); },
      new(...args) {
        const a = bindArgs(
          args,
          ["position", "columns", "rows", "bgcolor", "frame_color", "frame_width", "border_color", "border_width", "force_overlay"],
          {
            position: "top_right",
            columns: 1,
            rows: 1,
            bgcolor: "rgba(30, 34, 45, 0.88)",
            frame_color: "#434651",
            frame_width: 0,
            border_color: "#434651",
            border_width: 0,
          }
        );
        const cols = Math.max(1, Math.trunc(asNum(a.columns) || 1));
        const rows = Math.max(1, Math.trunc(asNum(a.rows) || 1));
        const cells = Object.create(null);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            cells[`${r}:${c}`] = makeTableCell({ bgcolor: a.bgcolor });
          }
        }
        const obj = {
          __type: "table",
          id: state.nextObjId++,
          createdBar: barIdx,
          deleted: false,
          position: a.position || "top_right",
          columns: cols,
          rows: rows,
          bgcolor: a.bgcolor || "rgba(30, 34, 45, 0.88)",
          frame_color: a.frame_color || "#434651",
          frame_width: Number(a.frame_width) || 0,
          border_color: a.border_color || "#434651",
          border_width: Number(a.border_width) || 0,
          cells,
          cell(...cargs) { return table.cell(this, ...cargs); },
          cell_set_text(c, r, t) { return table.cell_set_text(this, c, r, t); },
          cell_set_text_color(c, r, col) { return table.cell_set_text_color(this, c, r, col); },
          cell_set_bgcolor(c, r, col) { return table.cell_set_bgcolor(this, c, r, col); },
          cell_set_text_size(c, r, sz) { return table.cell_set_text_size(this, c, r, sz); },
          cell_set_text_halign(c, r, ha) { return table.cell_set_text_halign(this, c, r, ha); },
          cell_set_text_valign(c, r, va) { return table.cell_set_text_valign(this, c, r, va); },
          cell_set_width(c, r, w) { return table.cell_set_width(this, c, r, w); },
          cell_set_height(c, r, h) { return table.cell_set_height(this, c, r, h); },
          cell_set_tooltip(c, r, tip) { return table.cell_set_tooltip(this, c, r, tip); },
          set_bgcolor(col) { this.bgcolor = col; },
          set_border_color(col) { this.border_color = col; },
          set_border_width(w) { this.border_width = Number(w) || 0; },
          set_frame_color(col) { this.frame_color = col; },
          set_frame_width(w) { this.frame_width = Number(w) || 0; },
          set_position(pos) { this.position = pos; },
          clear(sc, sr, ec, er) { return table.clear(this, sc, sr, ec, er); },
          merge_cells() {},
          delete() { this.deleted = true; },
        };
        state.tables.push(obj);
        return obj;
      },
      cell(...args) {
        const a = bindArgs(
          args,
          ["table_id", "column", "row", "text", "width", "height", "text_color", "text_halign", "text_valign", "text_size", "bgcolor", "tooltip", "text_font_family"],
          { text: "" }
        );
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (!cell) return;
        if (a.text !== undefined) cell.text = a.text === null ? "" : String(a.text);
        if (a.width !== undefined) cell.width = Number(a.width) || 0;
        if (a.height !== undefined) cell.height = Number(a.height) || 0;
        if (a.text_color !== undefined) cell.text_color = a.text_color;
        if (a.text_halign !== undefined) cell.text_halign = a.text_halign;
        if (a.text_valign !== undefined) cell.text_valign = a.text_valign;
        if (a.text_size !== undefined) cell.text_size = a.text_size;
        if (a.bgcolor !== undefined) cell.bgcolor = a.bgcolor;
        if (a.tooltip !== undefined) cell.tooltip = String(a.tooltip || "");
      },
      cell_set_text(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "text"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.text = a.text === undefined || a.text === null ? "" : String(a.text);
      },
      cell_set_text_color(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "text_color"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.text_color = a.text_color;
      },
      cell_set_bgcolor(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "bgcolor"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.bgcolor = a.bgcolor;
      },
      cell_set_text_size(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "text_size"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.text_size = a.text_size;
      },
      cell_set_text_halign(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "text_halign"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.text_halign = a.text_halign;
      },
      cell_set_text_valign(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "text_valign"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.text_valign = a.text_valign;
      },
      cell_set_width(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "width"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.width = Number(a.width) || 0;
      },
      cell_set_height(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "height"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.height = Number(a.height) || 0;
      },
      cell_set_tooltip(...args) {
        const a = bindArgs(args, ["table_id", "column", "row", "tooltip"]);
        const cell = ensureTableCell(a.table_id, a.column, a.row);
        if (cell) cell.tooltip = String(a.tooltip || "");
      },
      set_bgcolor: (t, c) => { if (t) t.bgcolor = c; },
      set_border_color: (t, c) => { if (t) t.border_color = c; },
      set_border_width: (t, w) => { if (t) t.border_width = Number(w) || 0; },
      set_frame_color: (t, c) => { if (t) t.frame_color = c; },
      set_frame_width: (t, w) => { if (t) t.frame_width = Number(w) || 0; },
      set_position: (t, p) => { if (t) t.position = p; },
      clear(tbl, startCol = 0, startRow = 0, endCol, endRow) {
        if (!tbl || !tbl.cells) return;
        const ec = endCol === undefined ? tbl.columns - 1 : Math.trunc(asNum(endCol));
        const er = endRow === undefined ? tbl.rows - 1 : Math.trunc(asNum(endRow));
        for (let r = Math.trunc(asNum(startRow)); r <= er; r++) {
          for (let c = Math.trunc(asNum(startCol)); c <= ec; c++) {
            tbl.cells[`${r}:${c}`] = makeTableCell({ bgcolor: tbl.bgcolor });
          }
        }
      },
      merge_cells: () => {},
      delete: (t) => { if (t) t.deleted = true; },
    };

    const matrix = {
      new(...args) {
        const a = bindArgs(args, ["rows", "columns", "initial_value"], { rows: 0, columns: 0, initial_value: NaN });
        const r = Math.max(0, Math.trunc(asNum(a.rows) || 0));
        const c = Math.max(0, Math.trunc(asNum(a.columns) || 0));
        const data = Array.from({ length: r }, () => Array.from({ length: c }, () => a.initial_value));
        return {
          __type: "matrix", rows: r, columns: c, data,
          get(row, col) { return this.data[Math.trunc(row)]?.[Math.trunc(col)] ?? NaN; },
          set(row, col, v) { if (this.data[Math.trunc(row)]) this.data[Math.trunc(row)][Math.trunc(col)] = v; },
        };
      },
      get: (m, r, c) => (m && m.get ? m.get(r, c) : NaN),
      set: (m, r, c, v) => { if (m && m.set) m.set(r, c, v); },
      rows: (m) => (m ? m.rows : 0),
      columns: (m) => (m ? m.columns : 0),
      copy: (m) => (m ? { ...m, data: m.data.map((row) => row.slice()) } : null),
    };

    const map = {
      new() {
        const m = new Map();
        return {
          __type: "map",
          _m: m,
          put(k, v) { const prev = m.get(k); m.set(k, v); return prev; },
          get(k) { return m.has(k) ? m.get(k) : NaN; },
          contains(k) { return m.has(k); },
          remove(k) { const prev = m.get(k); m.delete(k); return prev; },
          keys() { return enhancePineArray(Array.from(m.keys())); },
          values() { return enhancePineArray(Array.from(m.values())); },
          size() { return m.size; },
          clear() { m.clear(); },
          copy() { const c = map.new(); m.forEach((v, k) => c.put(k, v)); return c; },
        };
      },
      put: (mp, k, v) => (mp ? mp.put(k, v) : undefined),
      get: (mp, k) => (mp ? mp.get(k) : NaN),
      contains: (mp, k) => (mp ? mp.contains(k) : false),
      remove: (mp, k) => (mp ? mp.remove(k) : undefined),
      keys: (mp) => (mp ? mp.keys() : enhancePineArray([])),
      values: (mp) => (mp ? mp.values() : enhancePineArray([])),
      size: (mp) => (mp ? mp.size() : 0),
      clear: (mp) => { if (mp) mp.clear(); },
      copy: (mp) => (mp ? mp.copy() : map.new()),
    };

    const position = {
      top_left: "top_left", top_center: "top_center", top_right: "top_right",
      middle_left: "middle_left", middle_center: "middle_center", middle_right: "middle_right",
      bottom_left: "bottom_left", bottom_center: "bottom_center", bottom_right: "bottom_right",
    };

    const font = { family_default: "default", family_monospace: "monospace" };
    const chart = {
      bg_color: "#131722",
      fg_color: "#D1D4DC",
      is_standard: true,
      left_visible_bar_time: 0,
      right_visible_bar_time: 0,
      point: {
        from_index: (idx, price) => ({ index: idx, price, time: NaN }),
        from_time: (t, price) => ({ index: NaN, price, time: t }),
        new: (t, idx, price) => ({ index: idx, price, time: t }),
        now: (price) => ({ index: barIdx, price, time: Std.time(ctx) }),
      },
    };
    const polyline = {
      new: () => ({ __type: "polyline", delete() {} }),
      delete: () => {},
    };
    const request = {
      security(...args) {
        const a = bindArgs(args, ["symbol", "timeframe", "expression"]);
        return a.expression;
      },
      security_lower_tf(...args) {
        const a = bindArgs(args, ["symbol", "timeframe", "expression"]);
        return enhancePineArray([a.expression]);
      },
    };
    const plotNs = {
      style_line: "plot.style_line", style_stepline: "plot.style_stepline", style_histogram: "plot.style_histogram",
      style_cross: "plot.style_cross", style_area: "plot.style_area", style_columns: "plot.style_columns",
      style_circles: "plot.style_circles", style_linebr: "plot.style_linebr", style_areabr: "plot.style_areabr",
      style_steplinebr: "plot.style_steplinebr", style_stepline_diamond: "plot.style_stepline_diamond",
    };
    const hlineNs = {
      style_solid: "hline.style_solid", style_dotted: "hline.style_dotted", style_dashed: "hline.style_dashed",
    };
    const alertNs = {
      freq_once_per_bar: "once_per_bar", freq_once_per_bar_close: "once_per_bar_close", freq_all: "all",
    };
    const currency = { NONE: "", USD: "USD", EUR: "EUR", BTC: "BTC", USDT: "USDT" };
    const scale = { right: "right", left: "left", none: "none" };
    const dayofweek = { sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6, saturday: 7 };
    const log = { info: () => {}, warning: () => {}, error: () => {} };
    const runtime = { error: (msg) => { throw new Error(String(msg || "runtime.error")); } };

    function nz(val, replacement) {
      if (val === undefined || val === null || (typeof val === "number" && Number.isNaN(val))) {
        return replacement !== undefined ? replacement : 0;
      }
      if (val && typeof val === "object" && typeof val.get === "function") {
        const v = val.get(0);
        return Std.na(v) ? (replacement !== undefined ? asNum(replacement) : 0) : v;
      }
      return val;
    }

    function naFn(val) {
      if (val === undefined) return NaN;
      if (val === null) return true;
      if (typeof val === "number") return Number.isNaN(val);
      if (typeof val === "object" && typeof val.get === "function") return Boolean(Std.na(val.get(0)));
      return false;
    }

    function fixnan(val) {
      return Std.fixnan(asNum(val), ctx);
    }

    function iff(cond, thenVal, elseVal) {
      return cond ? thenVal : elseVal;
    }

    function toInt(v) {
      const n = asNum(v);
      return Number.isFinite(n) ? Math.trunc(n) : NaN;
    }

    function toFloat(v) {
      return asNum(v);
    }

    function timestamp(...args) {
      if (args.length === 1 && typeof args[0] === "string") return Date.parse(args[0]);
      const [y, m, d, hh = 0, mm = 0, ss = 0] = args.map(asNum);
      return Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0);
    }

    function setBgColor(c) {
      const css = colorToCss(c);
      if (css && css !== "rgba(0, 0, 0, 0)") state.bgcolors.set(barIdx, css);
      else state.bgcolors.delete(barIdx);
    }

    const extend = { none: "none", left: "left", right: "right", both: "both" };
    const xloc = { bar_index: "bar_index", bar_time: "bar_time" };
    const yloc = { price: "price", abovebar: "abovebar", belowbar: "belowbar" };
    const size = { auto: "auto", tiny: "tiny", small: "small", normal: "normal", large: "large", huge: "huge" };
    const text = {
      align_left: "left", align_center: "center", align_right: "right",
      wrap_none: "none", wrap_auto: "auto", format_none: "none", format_bold: "bold", format_italic: "italic",
    };
    const shape = {
      xcross: "xcross", cross: "cross", triangleup: "triangleup", triangledown: "triangledown",
      flag: "flag", circle: "circle", arrowup: "arrowup", arrowdown: "arrowdown",
      labelup: "labelup", labeldown: "labeldown", square: "square", diamond: "diamond",
    };
    const location = {
      abovebar: "abovebar", belowbar: "belowbar", top: "top", bottom: "bottom", absolute: "absolute",
    };
    const format = { inherit: "inherit", price: "price", volume: "volume", percent: "percent", mintick: "mintick" };
    const display = { none: 0, pane: 1, data_window: 2, price_scale: 4, status_line: 8, all: 15 };
    const barmerge = { gaps_off: false, gaps_on: true, lookahead_off: false, lookahead_on: true };
    const order = { ascending: "ascending", descending: "descending" };
    const session = { regular: "regular", extended: "extended" };
    const strategy = {
      long: "long", short: "short", percent_of_equity: "percent_of_equity", fixed: "fixed", cash: "cash",
      position_size: 0, equity: 100000, closedtrades: 0, opentrades: 0,
      entry: () => {}, exit: () => {}, close: () => {}, close_all: () => {}, cancel: () => {}, cancel_all: () => {},
    };

    return {
      bindArgs, getSeries, recordSeries, asSeries, asNum, hist,
      ta, math, str, array, matrix, map, line, label, box, linefill, table, polyline, color,
      position, font, chart, request, plot: plotNs, hline: hlineNs, alert: alertNs, currency, scale, dayofweek, log, runtime,
      extend, xloc, yloc, size, text, shape, location, format, display, barmerge, order, session, strategy,
      nz, naFn, fixnan, iff, toInt, toFloat, timestamp, setBgColor,
    };
  }

  // =========================================================================
  // 5. Pine Script v5/v6 Compiler -> TradingView Charting Library v31 Indicator
  // =========================================================================
  function compilePineScript(source, scriptId, opts = {}) {
    const scriptStudyId = opts.scriptStudyId || ((id) => "LocalPine_" + encodeURIComponent(id) + "@tv-basicstudies-1");
    const getPineJS = opts.getPineJS || (() => window.__PineJS);
    const compilePineJSMode = opts.compilePineJSMode;

    if (compilePineJSMode && (/^\s*\/\/\s*@mode\s*=\s*pinejs/m.test(source) || /^\s*\(\s*\{[\s\S]*main\s*:/m.test(source))) {
      return compilePineJSMode(source, scriptId);
    }

    const logicalLines = preprocessPineLines(source);
    const { stmts: ast } = parseBlock(logicalLines, 0, 0);

    let title = "Custom Pine Script";
    let shortTitle = "CustomPine";
    let overlay = true;
    let precision = 2;
    let formatType = "price";
    let maxBarsBack = 1000;
    let maxLinesCount = 500;
    let maxLabelsCount = 500;
    let maxBoxesCount = 500;
    let maxHistoryLookback = 0;
    let hasDynamicLookback = false;
    let maxNumericInput = 0;

    const inputsMeta = [];
    const defaultInputs = {};
    const plotsMeta = [];
    const stylesMeta = {};
    const defaultStyles = {};
    const bandsMeta = [];
    const defaultBands = [];
    const filledAreas = [];
    const filledAreasStyle = {};

    const handleMap = new Map();
    const seriesVars = new Set();     // top-level vars with SeriesBuffer
    const persistentVars = new Map(); // varName -> slotKey (for `var` / `varip`)
    const colorVars = new Map();      // varName -> default hex color (for static plot colors)
    const userFuncs = new Set();
    const plotExpressions = [];       // { exprJs, offset, kind, location }

    function trackLookback(n) {
      if (n === "dynamic") {
        hasDynamicLookback = true;
        return;
      }
      if (Number.isFinite(n) && n > maxHistoryLookback) maxHistoryLookback = n;
    }

    function registerInput(kind, argsStr, lhsVar) {
      const { positional, named } = parseCallArgs(argsStr);
      const defRaw = named.defval ?? positional[0] ?? "14";
      const titleRaw = named.title ?? positional[1] ?? (lhsVar || "Input " + (inputsMeta.length + 1));
      const inpTitle = unquote(titleRaw) || lhsVar || ("Input " + (inputsMeta.length + 1));
      const id = "in_" + inputsMeta.length;

      // Pine v4 input(defval, title, type=input.bool)
      if (kind === "auto" && named.type) {
        const t = named.type.replace(/^input\./, "").trim();
        if (["int", "integer", "float", "bool", "source", "string", "color", "symbol", "timeframe", "session"].includes(t)) {
          kind = t === "integer" ? "int" : t;
        }
      }

      // Auto-detect kind from defval for bare input(...)
      if (kind === "auto") {
        const d = defRaw.trim();
        if (d === "true" || d === "false") kind = "bool";
        else if (d.startsWith("#") || d.startsWith("color.")) kind = "color";
        else if (/^(?:open|high|low|close|hl2|hlc3|ohlc4|volume)$/.test(d)) kind = "source";
        else if (d.startsWith('"') || d.startsWith("'")) kind = "string";
        else if (d.includes(".")) kind = "float";
        else kind = "int";
      }

      if (kind === "source") {
        const srcName = unquote(defRaw).toLowerCase() || "close";
        const validSrc = ["open", "high", "low", "close", "hl2", "hlc3", "ohlc4"].includes(srcName) ? srcName : "close";
        inputsMeta.push({
          id,
          name: inpTitle,
          type: "source",
          defval: validSrc,
          options: ["open", "high", "low", "close", "hl2", "hlc3", "ohlc4"],
        });
        defaultInputs[id] = validSrc;
        return `__getSource(${inputsMeta.length - 1})`;
      }

      if (kind === "bool") {
        const defVal = defRaw.trim() === "true";
        inputsMeta.push({ id, name: inpTitle, type: "bool", defval: defVal });
        defaultInputs[id] = defVal;
        return `Boolean(__input(${inputsMeta.length - 1}))`;
      }

      if (kind === "color") {
        const defHex = resolveColorExpr(defRaw, colorVars);
        if (lhsVar) colorVars.set(lhsVar, defHex);
        inputsMeta.push({ id, name: inpTitle, type: "color", defval: defHex });
        defaultInputs[id] = defHex;
        return `String(__input(${inputsMeta.length - 1}) || ${JSON.stringify(defHex)})`;
      }

      if (kind === "string" || kind === "timeframe" || kind === "session" || kind === "symbol") {
        const defVal = unquote(defRaw);
        const meta = { id, name: inpTitle, type: "text", defval: defVal };
        if (named.options) {
          const optM = named.options.match(/^\[([\s\S]*)\]$/);
          if (optM) meta.options = splitTopLevelArgs(optM[1]).map(unquote);
        }
        inputsMeta.push(meta);
        defaultInputs[id] = defVal;
        return `String(__input(${inputsMeta.length - 1}))`;
      }

      const numVal = parseFloat(defRaw);
      const isFloat = kind === "float" || kind === "price";
      const defVal = Number.isFinite(numVal) ? numVal : 14;
      const minVal = named.minval !== undefined ? parseFloat(named.minval) : (isFloat ? -1e9 : -1e9);
      const maxVal = named.maxval !== undefined ? parseFloat(named.maxval) : 1e9;
      const stepVal = named.step !== undefined ? parseFloat(named.step) : (isFloat ? 0.1 : 1);

      const meta = {
        id,
        name: inpTitle,
        type: isFloat ? "float" : "integer",
        defval: defVal,
        min: Number.isFinite(minVal) ? minVal : (isFloat ? 0 : 0),
        max: Number.isFinite(maxVal) ? maxVal : 1e9,
        step: Number.isFinite(stepVal) ? stepVal : (isFloat ? 0.1 : 1),
      };
      if (named.options) {
        const optM = named.options.match(/^\[([\s\S]*)\]$/);
        if (optM) meta.options = splitTopLevelArgs(optM[1]).map((v) => parseFloat(v)).filter(Number.isFinite);
      }
      inputsMeta.push(meta);
      defaultInputs[id] = defVal;
      if (Number.isFinite(defVal) && defVal > 1 && defVal <= 2000) {
        maxNumericInput = Math.max(maxNumericInput, Math.ceil(defVal));
      }
      return `Number(__input(${inputsMeta.length - 1}))`;
    }

    function registerPlot(argsStr, lhsVar, kind, localVars) {
      const { positional, named } = parseCallArgs(argsStr);
      if (positional.length === 0 && !named.series) {
        throw new Error("plot() 缺少数据序列参数");
      }
      const seriesExpr = named.series || positional[0];
      const titleRaw = named.title || positional[1] || ("Plot " + (plotsMeta.length + 1));
      const colorRaw = named.color || positional[2] || "color.blue";
      const linewidthRaw = named.linewidth || positional[3] || "2";
      const styleRaw = named.style || "";
      const offsetRaw = named.offset || "0";
      const transpRaw = named.transp || "0";
      const showLastRaw = named.show_last;

      const pid = "plot_" + plotsMeta.length;
      const plotTitle = unquote(titleRaw);
      const plotColor = resolveColorExpr(colorRaw, colorVars);
      const transp = Math.max(resolveTransparencyExpr(colorRaw), parseFloat(transpRaw) || 0);
      const lw = clamp(parseInt(linewidthRaw, 10) || 2, 1, 8);
      const offset = parseInt(offsetRaw, 10) || 0;
      trackLookback(Math.abs(offset));

      const exprCtx = { seriesVars, localVars, userFuncs, trackLookback };
      let exprJs = translateExpr(seriesExpr, exprCtx);

      if (kind === "plotshape" || kind === "plotarrow") {
        const shapeType = kind === "plotarrow" ? "shape_arrow_up" : resolveShapeStyle(styleRaw);
        const loc = resolveShapeLocation(named.location || "location.abovebar");
        plotsMeta.push({ id: pid, type: "shapes" });
        stylesMeta[pid] = { title: plotTitle, isHidden: false, location: loc, size: "auto", text: unquote(named.text || "") };
        defaultStyles[pid] = {
          plottype: shapeType,
          location: loc,
          color: plotColor,
          textColor: resolveColorExpr(named.textcolor || "color.white", colorVars),
          transparency: transp,
          visible: true,
          display: 15,
        };
        exprJs = `((__v) => (typeof __v === "boolean" ? (__v ? 1 : NaN) : (__v ? __rt.asNum(__v) : NaN)))(${exprJs})`;
      } else if (kind === "plotchar") {
        const loc = resolveShapeLocation(named.location || "location.abovebar");
        const ch = unquote(named.char || "★") || "★";
        plotsMeta.push({ id: pid, type: "chars" });
        stylesMeta[pid] = { title: plotTitle, isHidden: false, location: loc, size: "auto", text: unquote(named.text || "") };
        defaultStyles[pid] = {
          char: ch,
          location: loc,
          color: plotColor,
          textColor: resolveColorExpr(named.textcolor || "color.white", colorVars),
          transparency: transp,
          visible: true,
          display: 15,
        };
        exprJs = `((__v) => (typeof __v === "boolean" ? (__v ? 1 : NaN) : (__v ? __rt.asNum(__v) : NaN)))(${exprJs})`;
      } else {
        const plottype = resolvePlotType(styleRaw);
        plotsMeta.push({ id: pid, type: "line" });
        stylesMeta[pid] = { title: plotTitle, histogramBase: 0, joinPoints: false };
        defaultStyles[pid] = {
          linestyle: 0,
          linewidth: lw,
          plottype,
          trackPrice: Boolean(named.trackprice && named.trackprice.trim() !== "false"),
          transparency: transp,
          visible: true,
          display: 15,
          color: plotColor,
        };
      }

      if (showLastRaw !== undefined && parseInt(showLastRaw, 10) === 1) {
        exprJs = `(barstate.islast ? (${exprJs}) : NaN)`;
      }

      const slotIdx = plotExpressions.length;
      plotExpressions.push({ exprJs, offset });

      if (lhsVar) {
        handleMap.set(lhsVar, { type: "plot", id: pid });
      }
      return `__plots[${slotIdx}] = ${offset ? `{ value: __rt.asNum(${exprJs}), offset: ${offset} }` : `__rt.asNum(${exprJs})`};`;
    }

    function registerHline(argsStr, lhsVar) {
      const { positional, named } = parseCallArgs(argsStr);
      const priceRaw = named.price || positional[0] || "0";
      const titleRaw = named.title || positional[1] || ("Level " + (bandsMeta.length + 1));
      const colorRaw = named.color || positional[2] || "color.gray";
      const styleRaw = named.linestyle || positional[3] || "hline.style_dashed";
      const lwRaw = named.linewidth || positional[4] || "1";

      const hid = "hline_" + bandsMeta.length;
      bandsMeta.push({ id: hid, isHidden: false, name: unquote(titleRaw) });
      defaultBands.push({
        color: resolveColorExpr(colorRaw, colorVars),
        linestyle: resolveHlineStyle(styleRaw),
        linewidth: parseInt(lwRaw, 10) || 1,
        value: parseFloat(priceRaw) || 0,
        visible: true,
      });
      if (lhsVar) handleMap.set(lhsVar, { type: "hline", id: hid });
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
        color: resolveColorExpr(colorRaw, colorVars),
        transparency: transp,
        visible: true,
      };
    }

    // Parse LHS declaration: [var|varip] [series|simple|const] [type] name
    function parseDeclLhs(lhs) {
      const parts = lhs.trim().split(/\s+/);
      let isVar = false;
      let idx = 0;
      if (parts[idx] === "var" || parts[idx] === "varip") {
        isVar = true;
        idx++;
      }
      if (QUALIFIER_KEYWORDS.has(parts[idx])) idx++;
      // Optional array<T> or built-in type
      if (parts[idx] && (TYPE_KEYWORDS.has(parts[idx]) || /^array<[^>]+>$/.test(parts[idx]))) {
        idx++;
      }
      if (idx !== parts.length - 1) return null;
      const name = parts[idx];
      if (!/^[a-zA-Z_]\w*$/.test(name)) return null;
      return { isVar, name };
    }

    let tmpCounter = 0;

    function emitBlock(stmts, scope, returnLast = false) {
      // scope: { isTopLevel, localVars: Set, declaredHere: Set }
      const out = [];
      for (let idx = 0; idx < stmts.length; idx++) {
        const node = stmts[idx];
        const isLast = returnLast && idx === stmts.length - 1;
        const js = emitNode(node, scope, isLast);
        if (js) out.push(js);
      }
      return out.join("\n");
    }

    function emitNode(node, scope, returnValue = false) {
      const exprCtx = { seriesVars, localVars: scope.localVars, userFuncs, trackLookback };

      if (node.type === "funcdef") {
        userFuncs.add(node.name);
        const paramSpecs = node.paramsRaw ? splitTopLevelArgs(node.paramsRaw) : [];
        const paramNames = [];
        const paramDefaults = [];
        for (const spec of paramSpecs) {
          const eqM = spec.match(/^([\s\S]+?)\s*=\s*([\s\S]+)$/);
          const declPart = (eqM ? eqM[1] : spec).trim();
          const defExpr = eqM ? eqM[2].trim() : null;
          const tokens = declPart.split(/\s+/);
          const pName = tokens[tokens.length - 1];
          paramNames.push(pName);
          if (defExpr !== null) {
            paramDefaults.push(`${JSON.stringify(pName)}: ${translateExpr(defExpr, exprCtx)}`);
          }
        }
        const fnScope = {
          isTopLevel: false,
          localVars: new Set([...scope.localVars, ...paramNames]),
          declaredHere: new Set(paramNames),
        };
        const bodyJs = emitBlock(node.body, fnScope, true);
        const bindLine = paramNames.length
          ? `const __a = __rt.bindArgs(arguments, ${JSON.stringify(paramNames)}, { ${paramDefaults.join(", ")} });\n` +
            paramNames.map((n) => `let ${n} = __a[${JSON.stringify(n)}];`).join("\n")
          : "";
        return `function ${node.name}() {\n${bindLine}\n${bodyJs}\n}`;
      }

      if (node.type === "if") {
        let code = "";
        for (let b = 0; b < node.branches.length; b++) {
          const br = node.branches[b];
          const childScope = {
            isTopLevel: false,
            localVars: new Set(scope.localVars),
            declaredHere: new Set(),
          };
          const bodyJs = emitBlock(br.body, childScope, returnValue);
          if (b === 0) code += `if (${translateExpr(br.cond, exprCtx)}) {\n${bodyJs}\n}`;
          else if (br.cond !== null) code += ` else if (${translateExpr(br.cond, exprCtx)}) {\n${bodyJs}\n}`;
          else code += ` else {\n${bodyJs}\n}`;
        }
        return code;
      }

      if (node.type === "assign_if") {
        const decl = parseDeclLhs(node.lhs);
        if (!decl) return "";
        const iife = `(() => {\n${emitNode({ type: "if", branches: node.branches }, scope, true)}\n})()`;
        return emitAssignment(decl, node.op, iife, scope, true);
      }

      if (node.type === "for_range") {
        const id = ++tmpCounter;
        const startJs = translateExpr(node.startExpr, exprCtx);
        const endJs = translateExpr(node.endExpr, exprCtx);
        const stepJs = node.stepExpr ? translateExpr(node.stepExpr, exprCtx) : "1";
        const childScope = {
          isTopLevel: false,
          localVars: new Set([...scope.localVars, node.iterVar]),
          declaredHere: new Set([node.iterVar]),
        };
        const bodyJs = emitBlock(node.body, childScope, false);
        return (
          `{ const __fs${id} = __rt.asNum(${startJs}), __fe${id} = __rt.asNum(${endJs}), __ft${id} = __rt.asNum(${stepJs}); ` +
          `if (Number.isFinite(__fs${id}) && Number.isFinite(__fe${id}) && Number.isFinite(__ft${id}) && __ft${id} !== 0) { ` +
          `let __fg${id} = 0; ` +
          `for (let ${node.iterVar} = __fs${id}; (__ft${id} > 0 ? ${node.iterVar} <= __fe${id} : ${node.iterVar} >= __fe${id}); ${node.iterVar} += __ft${id}) { ` +
          `if (++__fg${id} > 500000) break;\n${bodyJs}\n} } }`
        );
      }

      if (node.type === "for_in") {
        const id = ++tmpCounter;
        const iterJs = translateExpr(node.iterExpr, exprCtx);
        const added = node.idxVar ? [node.idxVar, node.valVar] : [node.valVar];
        const childScope = {
          isTopLevel: false,
          localVars: new Set([...scope.localVars, ...added]),
          declaredHere: new Set(added),
        };
        const bodyJs = emitBlock(node.body, childScope, false);
        const bindIdx = node.idxVar ? `let ${node.idxVar} = __fi${id}; ` : "";
        return (
          `{ const __fa${id} = ${iterJs}; if (Array.isArray(__fa${id})) { ` +
          `for (let __fi${id} = 0; __fi${id} < __fa${id}.length; __fi${id}++) { ` +
          `${bindIdx}let ${node.valVar} = __fa${id}[__fi${id}];\n${bodyJs}\n} } }`
        );
      }

      if (node.type === "while") {
        const id = ++tmpCounter;
        const condJs = translateExpr(node.cond, exprCtx);
        const childScope = {
          isTopLevel: false,
          localVars: new Set(scope.localVars),
          declaredHere: new Set(),
        };
        const bodyJs = emitBlock(node.body, childScope, false);
        return `{ let __wg${id} = 0; while (${condJs}) { if (++__wg${id} > 500000) break;\n${bodyJs}\n} }`;
      }

      if (node.type === "switch") {
        const id = ++tmpCounter;
        const hasDisc = Boolean(node.disc);
        const initDisc = hasDisc ? `const __sw${id} = ${translateExpr(node.disc, exprCtx)};\n` : "";
        let chain = "";
        for (let c = 0; c < node.cases.length; c++) {
          const arm = node.cases[c];
          const childScope = { isTopLevel: false, localVars: new Set(scope.localVars), declaredHere: new Set() };
          const bodyJs = emitBlock(arm.body, childScope, Boolean(node.target) || returnValue);
          if (arm.caseExpr === null) {
            chain += (c > 0 ? " else " : "") + `{\n${bodyJs}\n}`;
          } else {
            const cond = hasDisc
              ? `(__sw${id} === (${translateExpr(arm.caseExpr, exprCtx)}))`
              : `(${translateExpr(arm.caseExpr, exprCtx)})`;
            chain += (c === 0 ? `if ${cond}` : ` else if ${cond}`) + ` {\n${bodyJs}\n}`;
          }
        }
        if (node.target) {
          const decl = parseDeclLhs(node.target.lhs);
          if (!decl) return "";
          const iife = `(() => {\n${initDisc}${chain}\n})()`;
          return emitAssignment(decl, node.target.op, iife, scope, true);
        }
        return `{ ${initDisc}${chain} }`;
      }

      // Statement or inline expression
      const line = node.text;

      // Ignore version / import / alertcondition / barcolor / indicator / study / strategy
      if (/^(?:import\s+|alertcondition\s*\(|barcolor\s*\()/.test(line)) {
        return "";
      }

      // bgcolor(...)
      const bgMatch = line.match(/^bgcolor\s*\(([\s\S]*)\)$/);
      if (bgMatch) {
        const { positional, named } = parseCallArgs(bgMatch[1]);
        const cExpr = named.color || positional[0] || "na";
        return `__rt.setBgColor(${translateExpr(cExpr, exprCtx)});`;
      }

      // indicator(...) / study(...) / strategy(...)
      const indMatch = line.match(/^(?:indicator|study|strategy)\s*\(([\s\S]*)\)$/);
      if (indMatch) {
        const { positional, named } = parseCallArgs(indMatch[1]);
        title = unquote(named.title || positional[0] || title);
        shortTitle = unquote(named.shorttitle || named.shortTitle || positional[1] || title);
        if (named.overlay !== undefined) overlay = named.overlay === "true";
        else if (positional[2] !== undefined) overlay = positional[2] === "true";
        if (named.precision !== undefined) precision = parseInt(named.precision, 10) || 2;
        if (named.max_bars_back !== undefined) maxBarsBack = parseInt(named.max_bars_back, 10) || maxBarsBack;
        if (named.max_lines_count !== undefined) maxLinesCount = parseInt(named.max_lines_count, 10) || maxLinesCount;
        if (named.max_labels_count !== undefined) maxLabelsCount = parseInt(named.max_labels_count, 10) || maxLabelsCount;
        if (named.max_boxes_count !== undefined) maxBoxesCount = parseInt(named.max_boxes_count, 10) || maxBoxesCount;
        if (named.format) {
          if (named.format.includes("volume")) formatType = "volume";
          else if (named.format.includes("percent")) formatType = "percent";
        }
        return "";
      }

      // plot(...) / plotshape(...) / plotchar(...) / plotarrow(...)
      const plotMatch = line.match(/^(?:([a-zA-Z_]\w*)\s*=\s*)?(plot|plotshape|plotchar|plotarrow)\s*\(([\s\S]*)\)$/);
      if (plotMatch) {
        return registerPlot(plotMatch[3], plotMatch[1], plotMatch[2], scope.localVars);
      }

      // hline(...)
      const hlineMatch = line.match(/^(?:([a-zA-Z_]\w*)\s*=\s*)?hline\s*\(([\s\S]*)\)$/);
      if (hlineMatch) {
        registerHline(hlineMatch[2], hlineMatch[1]);
        return "";
      }

      // fill(...)
      const fillMatch = line.match(/^fill\s*\(([\s\S]*)\)$/);
      if (fillMatch) {
        registerFill(fillMatch[1]);
        return "";
      }

      // break / continue
      if (line === "break" || line === "continue") return line + ";";

      // Tuple destructuring: [a, b, c] = expr
      const tupleMatch = line.match(/^\[\s*([a-zA-Z_]\w*(?:\s*,\s*[a-zA-Z_]\w*)+)\s*\]\s*(:?=)\s*([\s\S]+)$/);
      if (tupleMatch) {
        const names = tupleMatch[1].split(",").map((s) => s.trim());
        const op = tupleMatch[2];
        const rhsJs = translateExpr(tupleMatch[3], exprCtx);
        const linesOut = [];
        if (op === ":=") {
          linesOut.push(`[${names.join(", ")}] = ${rhsJs};`);
        } else {
          linesOut.push(`let [${names.join(", ")}] = ${rhsJs};`);
        }
        for (const n of names) {
          if (scope.isTopLevel) {
            seriesVars.add(n);
            linesOut.push(`const __s_${n} = __rt.recordSeries(${JSON.stringify("v_" + n)}, ${n});`);
          } else {
            scope.localVars.add(n);
            scope.declaredHere.add(n);
          }
        }
        return linesOut.join("\n");
      }

      // Compound assignment: name += expr | -= | *= | /= | %=
      const compMatch = line.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=|\/=|%=)\s*([\s\S]+)$/);
      if (compMatch) {
        const varName = compMatch[1];
        const op = compMatch[2];
        const rhsJs = translateExpr(compMatch[3], exprCtx);
        let code = `${varName} ${op} ${rhsJs};`;
        if (persistentVars.has(varName) && !scope.localVars.has(varName)) {
          code += ` __state.vars[${JSON.stringify(persistentVars.get(varName))}] = ${varName};`;
        }
        if (seriesVars.has(varName) && !scope.localVars.has(varName)) {
          code += ` __rt.recordSeries(${JSON.stringify("v_" + varName)}, ${varName});`;
        }
        return returnValue ? `${code}\nreturn ${varName};` : code;
      }

      // Variable assignment: [var|varip] [qual] [type] name = expr OR name := expr
      const assignMatch = line.match(/^([^=:!<>]+?)\s*(:?=)\s*(?!=)([\s\S]+)$/);
      if (assignMatch) {
        const decl = parseDeclLhs(assignMatch[1]);
        if (decl) {
          const op = assignMatch[2];
          const rhs = assignMatch[3].trim();

          // Check input.*(...)
          const inputMatch = rhs.match(/^input(?:\.(int|float|bool|source|string|color|timeframe|session|symbol|price|time))?\s*\(([\s\S]*)\)$/);
          if (inputMatch) {
            const kind = inputMatch[1] || "auto";
            const inputJs = registerInput(kind, inputMatch[2], decl.name);
            return emitAssignment(decl, op, inputJs, scope, true);
          }

          const rhsJs = translateExpr(rhs, exprCtx);
          return emitAssignment(decl, op, rhsJs, scope, true, returnValue);
        }
      }

      // Plain expression statement (e.g. function call, array.push, line.set_xy1, return expression in function)
      const exprJs = translateExpr(line, exprCtx);
      return returnValue ? `return (${exprJs});` : `${exprJs};`;
    }

    function emitAssignment(decl, op, rhsJs, scope, alreadyJs, returnValue = false) {
      const { isVar, name } = decl;
      const out = [];

      if (op === ":=") {
        out.push(`${name} = ${rhsJs};`);
        if (persistentVars.has(name) && !scope.localVars.has(name)) {
          out.push(`__state.vars[${JSON.stringify(persistentVars.get(name))}] = ${name};`);
        }
        if (seriesVars.has(name) && !scope.localVars.has(name)) {
          out.push(`__rt.recordSeries(${JSON.stringify("v_" + name)}, ${name});`);
        }
      } else if (isVar) {
        const slotKey = (scope.isTopLevel ? "var_" : `var_${++tmpCounter}_`) + name;
        persistentVars.set(name, slotKey);
        const alreadyDeclared = scope.declaredHere.has(name);
        out.push(`if (!__state.varInit[${JSON.stringify(slotKey)}]) { __state.vars[${JSON.stringify(slotKey)}] = ${rhsJs}; __state.varInit[${JSON.stringify(slotKey)}] = true; }`);
        out.push(`${alreadyDeclared ? "" : "let "}${name} = __state.vars[${JSON.stringify(slotKey)}];`);
        scope.declaredHere.add(name);
        if (scope.isTopLevel) {
          const sAlready = seriesVars.has(name);
          seriesVars.add(name);
          out.push(`${sAlready ? "" : "let "}__s_${name} = __rt.recordSeries(${JSON.stringify("v_" + name)}, ${name});`);
        } else {
          scope.localVars.add(name);
        }
      } else if (scope.isTopLevel) {
        const alreadyDeclared = scope.declaredHere.has(name);
        out.push(`${alreadyDeclared ? "" : "let "}${name} = ${rhsJs};`);
        scope.declaredHere.add(name);
        const sAlready = seriesVars.has(name);
        seriesVars.add(name);
        out.push(`${sAlready ? "" : "let "}__s_${name} = __rt.recordSeries(${JSON.stringify("v_" + name)}, ${name});`);
      } else {
        const alreadyDeclared = scope.declaredHere.has(name);
        out.push(`${alreadyDeclared ? "" : "let "}${name} = ${rhsJs};`);
        scope.declaredHere.add(name);
        scope.localVars.add(name);
      }

      if (returnValue) out.push(`return ${name};`);
      return out.join("\n");
    }

    const rootScope = { isTopLevel: true, localVars: new Set(), declaredHere: new Set() };
    const bodyCodeJs = emitBlock(ast, rootScope, false);

    // Allow drawing-only scripts (lines / labels / boxes with zero plot() statements)
    let hasHiddenDummyPlot = false;
    if (plotsMeta.length === 0) {
      hasHiddenDummyPlot = true;
      plotsMeta.push({ id: "plot_0", type: "line" });
      stylesMeta.plot_0 = { title: title, histogramBase: 0, joinPoints: false };
      defaultStyles.plot_0 = {
        linestyle: 0,
        linewidth: 1,
        plottype: 0,
        trackPrice: false,
        transparency: 100,
        visible: false,
        display: 0,
        color: "#2962FF",
      };
    }

    const dynamicDepth = hasDynamicLookback ? Math.max(maxNumericInput, 500) : Math.min(maxNumericInput, 500);
    const reqDepth = Math.min(
      Math.max(maxHistoryLookback, dynamicDepth) > 0 ? Math.max(maxHistoryLookback, dynamicDepth) + 10 : 0,
      Math.max(maxBarsBack, 500) + 10
    );
    const depthLineJs =
      reqDepth > 0
        ? `if (ctx && typeof ctx.setMinimumAdditionalDepth === "function") { ctx.setMinimumAdditionalDepth(${reqDepth}); }`
        : "";

    const plotInitLen = Math.max(plotExpressions.length, 1);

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
      const hlcc4 = (high + low + close + close) / 4;
      const time = Std.time(ctx);
      const time_close = time;
      const na = NaN;
      const bar_index = __barIdx;
      const last_bar_index = __barIdx;
      const barstate = {
        islast: Boolean(ctx && ctx.symbol && ctx.symbol.isLastBar),
        isfirst: __barIdx === 0 || Boolean(ctx && ctx.symbol && ctx.symbol.isFirstBar),
        isrealtime: Boolean(ctx && ctx.symbol && ctx.symbol.isLastBar && !ctx.symbol.isBarClosed),
        ishistory: Boolean(!ctx || !ctx.symbol || !ctx.symbol.isLastBar),
        isconfirmed: Boolean(ctx && ctx.symbol && ctx.symbol.isBarClosed),
        isnew: Boolean(ctx && ctx.symbol && ctx.symbol.isNewBar),
        islastconfirmedhistory: Boolean(ctx && ctx.symbol && ctx.symbol.isLastBar && ctx.symbol.isBarClosed),
      };
      const instrument = (ctx && ctx.symbol) || {};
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
      const color = __rt.color;
      const __s_open = __rt.recordSeries("__open", open);
      const __s_high = __rt.recordSeries("__high", high);
      const __s_low = __rt.recordSeries("__low", low);
      const __s_close = __rt.recordSeries("__close", close);
      const __s_volume = __rt.recordSeries("__volume", volume);
      const __s_hl2 = __rt.recordSeries("__hl2", hl2);
      const __s_hlc3 = __rt.recordSeries("__hlc3", hlc3);
      const __s_ohlc4 = __rt.recordSeries("__ohlc4", ohlc4);
      const __s_hlcc4 = __rt.recordSeries("__hlcc4", hlcc4);
      const __s_time = __rt.recordSeries("__time", time);
      const __s_time_close = __rt.recordSeries("__time_close", time_close);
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
      const __plots = new Array(${plotInitLen}).fill(NaN);
      ${bodyCodeJs}
      return __plots;
    `;

    let compiledRunner;
    try {
      compiledRunner = new Function("ctx", "__input", "PineJS", "__rt", "__state", "__barIdx", generatedFnBody);
    } catch (err) {
      throw new Error("表达式语法错误: " + err.message);
    }

    // Dry-run check across 3 synthetic bars (bar 0 = isfirst, bar 1, bar 2 = islast)
    // to validate syntax, var persistence, barstate.isfirst, and barstate.islast!
    try {
      const mockInput = (idx) => {
        const item = inputsMeta[idx];
        return item ? item.defval : 14;
      };
      const dryState = createPineState(maxBarsBack, maxLinesCount, maxLabelsCount, maxBoxesCount);
      for (let b = 0; b < 3; b++) {
        const { mockCtx, mockPineJS } = createDryRunEnv(b, b === 0, b === 2);
        const mockRt = createPineRuntime(mockCtx, mockInput, mockPineJS, dryState, b);
        compiledRunner(mockCtx, mockInput, mockPineJS, mockRt, dryState, b);
      }
    } catch (err) {
      throw new Error("脚本运行校验失败: " + (err && err.message ? err.message : String(err)));
    }

    const fullStudyId = scriptId ? scriptStudyId(scriptId) : title + "@tv-basicstudies-1";

    const metainfo = {
      _metainfoVersion: 53,
      id: fullStudyId,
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
        this._pineState = null;
        this.init = function (ctx, inputCallback) {
          this._context = ctx;
          this._input = inputCallback;
          if (reqDepth > 0 && ctx && typeof ctx.setMinimumAdditionalDepth === "function") {
            ctx.setMinimumAdditionalDepth(reqDepth);
          }
          this._pineState = createPineState(maxBarsBack, maxLinesCount, maxLabelsCount, maxBoxesCount);
        };
        this.main = function (ctx, inputCallback) {
          this._context = ctx;
          this._input = inputCallback;
          const pjs = getPineJS();
          try {
            const rawIdx = ctx && ctx.symbol && Number.isFinite(ctx.symbol.index) && ctx.symbol.index >= 0
              ? Math.trunc(ctx.symbol.index)
              : 0;
            const isFirst = Boolean(ctx && ctx.symbol && ctx.symbol.isFirstBar) || rawIdx === 0;
            if (!this._pineState || isFirst || rawIdx < this._pineState.lastBarIdx) {
              this._pineState = createPineState(maxBarsBack, maxLinesCount, maxLabelsCount, maxBoxesCount);
            }
            const state = this._pineState;
            const isLast = Boolean(ctx && ctx.symbol && ctx.symbol.isLastBar);
            // Roll back ephemeral drawings created on this same unconfirmed bar tick,
            // or drawings previously created during an earlier bar's barstate.islast pass.
            if (rawIdx === state.lastBarIdx) {
              state.lines = state.lines.filter((l) => l.createdBar !== rawIdx);
              state.labels = state.labels.filter((l) => l.createdBar !== rawIdx);
              state.boxes = state.boxes.filter((b) => b.createdBar !== rawIdx);
              state.linefills = state.linefills.filter((lf) => lf.createdBar !== rawIdx);
              state.tables = state.tables.filter((t) => t.createdBar !== rawIdx);
            } else if (isLast) {
              state.labels = state.labels.filter((l) => !l.createdOnLastBar);
            }
            state.lastBarIdx = rawIdx;
            state.inLastBar = isLast;

            const tMs = pjs.Std.time(ctx);
            if (Number.isFinite(tMs)) state.barTimes.set(rawIdx, tMs);
            state.barOHLC.set(rawIdx, {
              o: pjs.Std.open(ctx),
              h: pjs.Std.high(ctx),
              l: pjs.Std.low(ctx),
              c: pjs.Std.close(ctx),
            });

            const rt = createPineRuntime(ctx, inputCallback, pjs, state, rawIdx);
            const result = compiledRunner(ctx, inputCallback, pjs, rt, state, rawIdx);

            // Publish drawings snapshot to Charting Library overlay when on last bar
            if (isLast && typeof window !== "undefined" && window.PineDrawingOverlay) {
              const sym = ctx && ctx.symbol;
              const ticker = (sym && (sym.tickerid || sym.ticker || sym.info?.full_name || sym.info?.name)) || "";
              const period = String((sym && (sym.period || sym.resolution)) || "");
              const hasDrawings =
                state.lines.some((l) => !l.deleted) ||
                state.labels.some((l) => !l.deleted) ||
                state.boxes.some((b) => !b.deleted) ||
                state.tables.some((t) => !t.deleted) ||
                state.bgcolors.size > 0;
              window.PineDrawingOverlay.publish(metainfo.id, ticker, period, hasDrawings ? state : null);
            }

            return result;
          } catch (err) {
            if (pjs && pjs.Std && typeof pjs.Std.error === "function") {
              pjs.Std.error(String(err && err.message ? err.message : err).replace(/:/g, " "));
            }
            throw err;
          }
        };
      },
    };

    return {
      indicator,
      generatedFnBody,
      summary: {
        mode: "Pine Script",
        title,
        shortTitle,
        overlay,
        inputsCount: inputsMeta.length,
        plotsCount: hasHiddenDummyPlot ? 0 : plotsMeta.length,
        hlinesCount: bandsMeta.length,
        fillsCount: filledAreas.length,
      },
    };
  }

  function createDryRunEnv(barIdx = 100, isFirst = false, isLast = true) {
    const mockSeries = { get: () => 60000, set: () => {} };
    const now = Date.now() - (2 - barIdx) * 3600 * 1000;
    const mockCtx = {
      new_var: () => mockSeries,
      setMinimumAdditionalDepth: () => {},
      symbol: {
        time: now,
        bartime: () => now,
        open: 60000,
        high: 61000,
        low: 59000,
        close: 60500,
        volume: 100,
        index: barIdx,
        minTick: 0.01,
        ticker: "SYMBOL",
        tickerid: "EXCHANGE:SYMBOL",
        info: { type: "", timezone: "Etc/UTC" },
        timezone: "Etc/UTC",
        currencyCode: "USD",
        period: "1D",
        resolution: "1D",
        isLastBar: isLast,
        isFirstBar: isFirst,
        isBarClosed: !isLast,
        isNewBar: true,
      },
    };
    const mockStd = new Proxy(
      {
        open: () => 60000,
        high: () => 61000,
        low: () => 59000,
        close: () => 60500,
        volume: () => 100,
        hl2: () => 60000,
        hlc3: () => 60166,
        ohlc4: () => 60125,
        time: () => now,
        na: (v) => v === null || v === undefined || Number.isNaN(v),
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
          return () => 60000;
        },
      }
    );
    return { mockCtx, mockPineJS: { Std: mockStd } };
  }

  // =========================================================================
  // 6. Charting Library v31 Drawing Overlay (renders line / label / box / bgcolor)
  // =========================================================================
  const PineDrawingOverlay = (() => {
    // snapshots: Map<studyId, Map<symPeriodKey, Snapshot>>
    const snapshots = new Map();
    const canvases = new WeakMap(); // paneEl -> { canvas, ctx, lastSig }
    let rafId = 0;
    let running = false;

    function normTicker(t) {
      return String(t || "").trim().toUpperCase();
    }

    function normPeriod(p) {
      const s = String(p || "").trim().toUpperCase();
      if (s === "D") return "1D";
      if (s === "W") return "1W";
      if (s === "M") return "1M";
      return s;
    }

    function publish(studyId, ticker, period, state) {
      let bySym = snapshots.get(studyId);
      if (!bySym) {
        bySym = new Map();
        snapshots.set(studyId, bySym);
      }
      const key = normTicker(ticker) + "|" + normPeriod(period);
      if (!state) {
        bySym.delete(key);
      } else {
        bySym.set(key, {
          updatedAt: Date.now(),
          barTimes: new Map(state.barTimes),
          barOHLC: new Map(state.barOHLC),
          lastBarIdx: state.lastBarIdx,
          lines: state.lines.filter((l) => !l.deleted).map((l) => ({ ...l })),
          labels: state.labels.filter((l) => !l.deleted).map((l) => ({ ...l })),
          boxes: state.boxes.filter((b) => !b.deleted).map((b) => ({ ...b })),
          tables: state.tables.filter((t) => !t.deleted).map((t) => ({
            ...t,
            cells: Object.fromEntries(Object.entries(t.cells).map(([k, v]) => [k, { ...v }])),
          })),
          bgcolors: new Map(state.bgcolors),
        });
      }
      ensureLoop();
    }

    function clearStudy(studyId) {
      snapshots.delete(studyId);
      ensureLoop();
    }

    function hasAnySnapshots() {
      for (const bySym of snapshots.values()) {
        if (bySym.size > 0) return true;
      }
      return false;
    }

    function ensureLoop() {
      if (running || typeof window === "undefined" || typeof document === "undefined") return;
      running = true;
      const tick = () => {
        try {
          renderAllCharts();
        } catch (_) {}
        if (hasAnySnapshots()) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          running = false;
          rafId = 0;
        }
      };
      rafId = window.requestAnimationFrame(tick);
    }

    function resolveBarX(val, xlocMode, snap, timeScale) {
      if (!Number.isFinite(Number(val))) return null;
      const num = Number(val);
      let timeSec = null;
      if (xlocMode === "bar_time") {
        timeSec = num > 1e11 ? Math.floor(num / 1000) : Math.floor(num);
      } else {
        const bi = Math.round(num);
        const ms = snap.barTimes.get(bi);
        if (Number.isFinite(ms)) {
          timeSec = Math.floor(ms / 1000);
        } else if (snap.lastBarIdx > 0) {
          const tLast = snap.barTimes.get(snap.lastBarIdx);
          const tPrev = snap.barTimes.get(snap.lastBarIdx - 1);
          if (Number.isFinite(tLast) && Number.isFinite(tPrev) && tLast > tPrev) {
            const step = tLast - tPrev;
            const lastSec = Math.floor(tLast / 1000);
            const lastIdx = timeScale.timePointToIndex(lastSec);
            if (Number.isFinite(lastIdx)) {
              return timeScale.indexToCoordinate(lastIdx + (bi - snap.lastBarIdx));
            }
            timeSec = Math.floor((tLast + (bi - snap.lastBarIdx) * step) / 1000);
          }
        }
      }
      if (!Number.isFinite(timeSec)) return null;
      let tpIdx = timeScale.timePointToIndex(timeSec);
      if (tpIdx === null || tpIdx === undefined || !Number.isFinite(tpIdx)) {
        tpIdx = timeScale.timePointToIndex(timeSec, 1);
      }
      if (tpIdx === null || tpIdx === undefined || !Number.isFinite(tpIdx)) return null;
      const coord = timeScale.indexToCoordinate(tpIdx);
      return Number.isFinite(coord) ? coord : null;
    }

    function fontSizePx(sz) {
      switch (sz) {
        case "tiny": return 8;
        case "small": return 9;
        case "large": return 14;
        case "huge": return 18;
        default: return 11;
      }
    }

    function drawSnapshot(ctx, w, h, snap, timeScale, priceScale, firstValue) {
      // 1. Background colors
      if (snap.bgcolors && snap.bgcolors.size > 0) {
        const barW = Math.max(2, (typeof timeScale.barSpacing === "function" ? timeScale.barSpacing() : 6));
        snap.bgcolors.forEach((css, bIdx) => {
          const x = resolveBarX(bIdx, "bar_index", snap, timeScale);
          if (x === null || x < -barW || x > w + barW) return;
          ctx.fillStyle = css;
          ctx.fillRect(x - barW / 2, 0, barW, h);
        });
      }

      // 2. Boxes
      for (const b of snap.boxes) {
        const x1 = resolveBarX(b.left, b.xloc, snap, timeScale);
        const x2 = resolveBarX(b.right, b.xloc, snap, timeScale);
        const y1 = priceScale.priceToCoordinate(Number(b.top), firstValue);
        const y2 = priceScale.priceToCoordinate(Number(b.bottom), firstValue);
        if (x1 === null || x2 === null || !Number.isFinite(y1) || !Number.isFinite(y2)) continue;
        let rx1 = Math.min(x1, x2);
        let rx2 = Math.max(x1, x2);
        if (b.extend === "right" || b.extend === "both") rx2 = w;
        if (b.extend === "left" || b.extend === "both") rx1 = 0;
        const ry1 = Math.min(y1, y2);
        const ry2 = Math.max(y1, y2);
        const bg = colorToCss(b.bgcolor);
        if (bg && bg !== "rgba(0, 0, 0, 0)") {
          ctx.fillStyle = bg;
          ctx.fillRect(rx1, ry1, rx2 - rx1, ry2 - ry1);
        }
        const bc = colorToCss(b.border_color);
        if (bc && bc !== "rgba(0, 0, 0, 0)" && b.border_width > 0) {
          ctx.strokeStyle = bc;
          ctx.lineWidth = b.border_width;
          ctx.setLineDash(b.border_style === "dashed" ? [6, 4] : b.border_style === "dotted" ? [2, 2] : []);
          ctx.strokeRect(rx1, ry1, rx2 - rx1, ry2 - ry1);
          ctx.setLineDash([]);
        }
        if (b.text) {
          ctx.fillStyle = colorToCss(b.text_color) || "#FFFFFF";
          ctx.font = `${fontSizePx(b.text_size)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(b.text, (rx1 + rx2) / 2, (ry1 + ry2) / 2);
        }
      }

      // 3. Lines
      for (const l of snap.lines) {
        const x1 = resolveBarX(l.x1, l.xloc, snap, timeScale);
        const x2 = resolveBarX(l.x2, l.xloc, snap, timeScale);
        const y1 = priceScale.priceToCoordinate(Number(l.y1), firstValue);
        const y2 = priceScale.priceToCoordinate(Number(l.y2), firstValue);
        if (x1 === null || x2 === null || !Number.isFinite(y1) || !Number.isFinite(y2)) continue;
        if ((x1 < -50 && x2 < -50 && l.extend === "none") || (x1 > w + 50 && x2 > w + 50 && l.extend === "none")) continue;
        const stroke = colorToCss(l.color);
        if (!stroke || stroke === "rgba(0, 0, 0, 0)") continue;

        let lx1 = x1, ly1 = y1, lx2 = x2, ly2 = y2;
        if (l.extend !== "none" && Math.abs(x2 - x1) > 0.001) {
          const slope = (y2 - y1) / (x2 - x1);
          if (l.extend === "right" || l.extend === "both") {
            const targetX = x2 >= x1 ? w : 0;
            ly2 = y1 + slope * (targetX - x1);
            lx2 = targetX;
          }
          if (l.extend === "left" || l.extend === "both") {
            const targetX = x2 >= x1 ? 0 : w;
            ly1 = y1 + slope * (targetX - x1);
            lx1 = targetX;
          }
        }

        ctx.beginPath();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = clamp(Number(l.width) || 1, 0.5, 10);
        ctx.setLineDash(l.style === "dashed" ? [6, 4] : l.style === "dotted" ? [2, 2] : []);
        ctx.moveTo(lx1, ly1);
        ctx.lineTo(lx2, ly2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 4. Labels
      for (const lb of snap.labels) {
        const x = resolveBarX(lb.x, lb.xloc, snap, timeScale);
        if (x === null || x < -40 || x > w + 40) continue;
        let price = Number(lb.y);
        if (lb.yloc === "abovebar" || lb.yloc === "belowbar") {
          const ohlc = snap.barOHLC.get(Math.round(Number(lb.x)));
          if (ohlc) price = lb.yloc === "abovebar" ? ohlc.h : ohlc.l;
        }
        const y = priceScale.priceToCoordinate(price, firstValue);
        if (!Number.isFinite(y) || y < -40 || y > h + 40) continue;

        const bg = colorToCss(lb.color);
        const tc = colorToCss(lb.textcolor) || "#FFFFFF";
        const fz = fontSizePx(lb.size);
        const st = String(lb.style || "label_down");
        const isUp = st.includes("up");
        const isDown = st.includes("down");
        const isTransparentBg = !bg || bg === "rgba(0, 0, 0, 0)";
        const padX = 6, padY = 3, ptr = 5;

        ctx.font = `600 ${fz}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
        const lines = String(lb.text || "").split("\n");
        let maxTw = 0;
        for (const t of lines) maxTw = Math.max(maxTw, ctx.measureText(t).width);
        const lineH = fz + 3;
        const boxW = Math.max(maxTw + padX * 2, 16);
        const boxH = lines.length * lineH + padY * 2;

        if (!isTransparentBg && st !== "none") {
          ctx.fillStyle = bg;
          if (st === "circle") {
            ctx.beginPath();
            ctx.arc(x, y, fz * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else if (st === "triangleup" || st === "arrowup") {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 6, y + 10);
            ctx.lineTo(x + 6, y + 10);
            ctx.closePath();
            ctx.fill();
          } else if (st === "triangledown" || st === "arrowdown") {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 6, y - 10);
            ctx.lineTo(x + 6, y - 10);
            ctx.closePath();
            ctx.fill();
          } else {
            const bx = x - boxW / 2;
            const by = isDown ? y - boxH - ptr : isUp ? y + ptr : y - boxH / 2;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(bx, by, boxW, boxH, 4) : ctx.rect(bx, by, boxW, boxH);
            ctx.fill();
            if (isDown) {
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x - ptr, y - ptr);
              ctx.lineTo(x + ptr, y - ptr);
              ctx.closePath();
              ctx.fill();
            } else if (isUp) {
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x - ptr, y + ptr);
              ctx.lineTo(x + ptr, y + ptr);
              ctx.closePath();
              ctx.fill();
            }
          }
        }

        if (lb.text) {
          ctx.fillStyle = tc;
          ctx.textAlign = lb.textalign === "left" ? "left" : lb.textalign === "right" ? "right" : "center";
          ctx.textBaseline = "middle";
          const yOffset = isTransparentBg
            ? (isDown ? -(fz * 0.65) : isUp ? (fz * 0.65) : 0)
            : (isDown ? -(boxH / 2 + ptr) : isUp ? (boxH / 2 + ptr) : 0);
          const startY = y + yOffset - ((lines.length - 1) * lineH) / 2;
          for (let li = 0; li < lines.length; li++) {
            ctx.fillText(lines[li], x, startY + li * lineH);
          }
        }
      }

      // 5. Tables (Pine table.new / table.cell)
      if (snap.tables && snap.tables.length > 0) {
        const margin = 12;
        for (const tbl of snap.tables) {
          const rows = Math.max(1, tbl.rows || 1);
          const cols = Math.max(1, tbl.columns || 1);
          const colWidths = new Array(cols).fill(28);
          const rowHeights = new Array(rows).fill(22);

          let hasContent = false;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const cell = tbl.cells[`${r}:${c}`];
              if (!cell) continue;
              const txt = String(cell.text || "");
              if (txt) hasContent = true;
              const fz = fontSizePx(cell.text_size);
              ctx.font = `600 ${fz}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
              const lines = txt.split("\n");
              let mw = 0;
              for (const ln of lines) mw = Math.max(mw, ctx.measureText(ln).width);
              colWidths[c] = Math.max(colWidths[c], Math.ceil(mw) + 16);
              rowHeights[r] = Math.max(rowHeights[r], lines.length * (fz + 4) + 10);
            }
          }
          if (!hasContent) continue;

          const totalW = colWidths.reduce((a, b) => a + b, 0);
          const totalH = rowHeights.reduce((a, b) => a + b, 0);
          const pos = String(tbl.position || "top_right");

          let startX = w - totalW - margin;
          if (pos.endsWith("_left")) startX = margin;
          else if (pos.endsWith("_center")) startX = Math.round((w - totalW) / 2);

          let startY = margin;
          if (pos.startsWith("bottom_")) startY = h - totalH - margin;
          else if (pos.startsWith("middle_")) startY = Math.round((h - totalH) / 2);

          const bw = clamp(Number(tbl.border_width) || 0, 0, 6);
          const bc = colorToCss(tbl.border_color) || "rgba(67, 70, 81, 0.9)";

          let cy = startY;
          for (let r = 0; r < rows; r++) {
            let cx = startX;
            const rh = rowHeights[r];
            for (let c = 0; c < cols; c++) {
              const cw = colWidths[c];
              const cell = tbl.cells[`${r}:${c}`] || {};
              const bg = colorToCss(cell.bgcolor || tbl.bgcolor) || "rgba(30, 34, 45, 0.88)";
              ctx.fillStyle = bg;
              ctx.fillRect(cx, cy, cw, rh);
              if (bw > 0) {
                ctx.strokeStyle = bc;
                ctx.lineWidth = Math.min(bw, 2);
                ctx.strokeRect(cx, cy, cw, rh);
              }
              if (cell.text) {
                const fz = fontSizePx(cell.text_size);
                ctx.font = `600 ${fz}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
                ctx.fillStyle = colorToCss(cell.text_color) || "#D1D4DC";
                ctx.textBaseline = "middle";
                const halign = cell.text_halign || "center";
                ctx.textAlign = halign === "left" ? "left" : halign === "right" ? "right" : "center";
                const tx = halign === "left" ? cx + 8 : halign === "right" ? cx + cw - 8 : cx + cw / 2;
                const lines = String(cell.text).split("\n");
                const lh = fz + 4;
                const ty0 = cy + rh / 2 - ((lines.length - 1) * lh) / 2;
                for (let li = 0; li < lines.length; li++) {
                  ctx.fillText(lines[li], tx, ty0 + li * lh);
                }
              }
              cx += cw;
            }
            cy += rh;
          }

          const fw = clamp(Number(tbl.frame_width) || 0, 0, 6);
          if (fw > 0) {
            ctx.strokeStyle = colorToCss(tbl.frame_color) || bc;
            ctx.lineWidth = fw;
            ctx.strokeRect(startX, startY, totalW, totalH);
          }
        }
      }
    }

    function getOrCreateOverlayCanvas(paneCanvas) {
      const parent = paneCanvas.parentElement;
      if (!parent) return null;
      let rec = canvases.get(parent);
      if (rec && rec.canvas.isConnected) return rec;
      const doc = parent.ownerDocument;
      const canvas = doc.createElement("canvas");
      canvas.className = "tv-pine-drawing-overlay";
      canvas.style.cssText = "position:absolute;top:0;left:0;pointer-events:none;z-index:4;";
      if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
      parent.appendChild(canvas);
      rec = { canvas, ctx: canvas.getContext("2d"), lastSig: "" };
      canvases.set(parent, rec);
      return rec;
    }

    function renderAllCharts() {
      const iframes = document.querySelectorAll("iframe");
      for (const iframe of iframes) {
        const cw = iframe && iframe.contentWindow;
        const col = cw && cw.tradingViewApi && cw.tradingViewApi._chartWidgetCollection;
        if (!col) continue;
        renderWidgetCollection(cw, col);
      }
    }

    function renderWidgetCollection(cw, col) {
      const widgets = typeof col.getAll === "function"
        ? col.getAll()
        : (col.activeChartWidget?.value?.() ? [col.activeChartWidget.value()] : []);

      for (const widget of widgets) {
        const modelWrapper = widget && widget.model && widget.model();
        const model = modelWrapper && modelWrapper.model ? modelWrapper.model() : modelWrapper;
        if (!model || typeof model.studiesWV !== "function") continue;

        const timeScale = model.timeScale && model.timeScale();
        const mainSeries = model.mainSeries && model.mainSeries();
        if (!timeScale || !mainSeries) continue;

        const symInfo = mainSeries.symbolInfo && mainSeries.symbolInfo();
        const ticker = normTicker((symInfo && (symInfo.full_name || symInfo.ticker || symInfo.name)) || (mainSeries.symbol && mainSeries.symbol()));
        const period = normPeriod(mainSeries.interval && mainSeries.interval());
        const key = ticker + "|" + period;

        const paneWidgets = typeof widget.paneWidgets === "function" ? widget.paneWidgets() : [];
        const activeDrawsByPane = new Map(); // paneObj -> [{ study, snap }]

        const studies = model.studiesWV().value() || [];
        for (const study of studies) {
          const meta = study.metaInfo && study.metaInfo();
          const fullId = meta && (meta.fullId || meta.id);
          if (!fullId) continue;
          const bySym = snapshots.get(fullId);
          if (!bySym || bySym.size === 0) continue;
          const visible = typeof study.isVisible === "function" ? study.isVisible() : true;
          if (!visible) continue;
          let snap = bySym.get(key);
          if (!snap) {
            const pSuffix = "|" + period;
            for (const [k, v] of bySym.entries()) {
              if (k.endsWith(pSuffix)) { snap = v; break; }
            }
          }
          if (!snap) continue;
          const pane = model.paneForSource && model.paneForSource(study);
          if (!pane) continue;
          if (!activeDrawsByPane.has(pane)) activeDrawsByPane.set(pane, []);
          activeDrawsByPane.get(pane).push({ study, snap });
        }

        for (const pw of paneWidgets) {
          const pane = pw.state && pw.state();
          const paneEl = (pw.getElement && pw.getElement()) || pw._cell || pw._paneCell;
          const paneCanvas = (pw._canvasBinding && pw._canvasBinding.canvasElement) || (paneEl && paneEl.querySelector("canvas"));
          if (!paneCanvas) continue;
          const draws = activeDrawsByPane.get(pane);
          const rec = canvases.get(paneCanvas.parentElement);

          if (!draws || draws.length === 0) {
            if (rec && rec.lastSig !== "EMPTY") {
              rec.ctx.clearRect(0, 0, rec.canvas.width, rec.canvas.height);
              rec.lastSig = "EMPTY";
            }
            continue;
          }

          const overlay = getOrCreateOverlayCanvas(paneCanvas);
          if (!overlay) continue;

          const rect = paneCanvas.getBoundingClientRect();
          const w = Math.round(rect.width);
          const h = Math.round(rect.height);
          const dpr = cw.devicePixelRatio || window.devicePixelRatio || 1;
          if (w <= 0 || h <= 0) continue;

          const mainPs = mainSeries.priceScale?.() || pane.mainDataSource?.()?.priceScale?.();
          const mainFvRaw = mainSeries.firstValue?.() ?? pane.mainDataSource?.()?.firstValue?.();
          const mainFv = Number.isFinite(mainFvRaw) ? mainFvRaw : null;
          const firstStudyPs = draws[0].study.priceScale?.() || mainPs;
          const firstStudyFvRaw = draws[0].study.firstValue?.();
          const firstValue = Number.isFinite(firstStudyFvRaw) ? firstStudyFvRaw : mainFv;
          const priceScale = firstStudyPs || mainPs;
          if (!priceScale || firstValue === null) continue;

          const visRange = timeScale.visibleBarsStrictRange?.();
          const pRange = priceScale.priceRange?.();
          const sig = [
            w, h, dpr,
            visRange ? `${visRange.firstBar()}:${visRange.lastBar()}` : "",
            timeScale.rightOffset?.() ?? "",
            timeScale.barSpacing?.() ?? "",
            pRange ? `${pRange.minValue()}:${pRange.maxValue()}` : "",
            draws.map((d) => `${d.snap.updatedAt}:${d.snap.lines.length}:${d.snap.labels.length}:${d.snap.boxes.length}:${d.snap.tables ? d.snap.tables.length : 0}`).join(","),
          ].join("|");

          if (sig === overlay.lastSig) continue;
          overlay.lastSig = sig;

          const bw = Math.round(w * dpr);
          const bh = Math.round(h * dpr);
          if (overlay.canvas.width !== bw || overlay.canvas.height !== bh) {
            overlay.canvas.width = bw;
            overlay.canvas.height = bh;
            overlay.canvas.style.width = w + "px";
            overlay.canvas.style.height = h + "px";
          }

          const octx = overlay.ctx;
          octx.save();
          octx.setTransform(dpr, 0, 0, dpr, 0, 0);
          octx.clearRect(0, 0, w, h);
          for (const { study, snap } of draws) {
            const isOverlay = Boolean(study.metaInfo?.()?.is_price_study);
            const ps = (isOverlay && mainPs) || study.priceScale?.() || priceScale;
            const sFv = study.firstValue?.();
            const fv = isOverlay && mainFv !== null ? mainFv : (Number.isFinite(sFv) ? sFv : firstValue);
            if (ps && Number.isFinite(fv)) {
              drawSnapshot(octx, w, h, snap, timeScale, ps, fv);
            }
          }
          octx.restore();
        }
      }
    }

    return { publish, clearStudy, renderAllCharts };
  })();

  const api = {
    COLOR_MAP,
    compilePineScript,
    createPineRuntime,
    createDryRunEnv,
    createPineState,
    PineDrawingOverlay,
    resolveColorExpr,
    resolveTransparencyExpr,
    resolvePlotType,
    resolveHlineStyle,
    parseCallArgs,
    splitTopLevelArgs,
    unquote,
  };

  if (typeof window !== "undefined") {
    window.PineEngine = api;
    window.PineDrawingOverlay = PineDrawingOverlay;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
