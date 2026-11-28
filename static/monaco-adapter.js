// Local editing UI. The chart integration owns loading, saving and running scripts.
(() => {
  "use strict";
  const base = new URL("monaco/", document.currentScript?.src || location.href);
  const clients = new WeakMap();
  let loading;
  const signatures = {
    "indicator": ["title, overlay", "声明指标", 'indicator("${1:指标}", overlay=${2:true})'],
    "strategy": ["title, overlay", "声明策略", 'strategy("${1:策略}", overlay=${2:true})'],
    "plot": ["series, title, color", "绘制数值序列", 'plot(${1:close}, title="${2:收盘价}")'],
    "plotshape": ["series, title, style", "绘制形状", "plotshape(${1:condition})"],
    "plotchar": ["series, title, char", "绘制字符", 'plotchar(${1:condition}, char="${2:●}")'],
    "hline": ["price, title, color", "绘制水平线", "hline(${1:0})"],
    "fill": ["plot1, plot2, color", "填充两条曲线之间的区域", "fill(${1:p1}, ${2:p2}, ${3:color.blue})"],
    "bgcolor": ["color", "设置背景色", "bgcolor(${1:color.gray})"],
    "barcolor": ["color", "设置 K 线颜色", "barcolor(${1:color.blue})"],
    "alertcondition": ["condition, title, message", "声明提醒条件", "alertcondition(${1:condition})"],
    "input.int": ["defval, title", "整数输入", 'input.int(${1:14}, "${2:周期}")'],
    "input.float": ["defval, title", "小数输入", 'input.float(${1:1.0}, "${2:数值}")'],
    "input.bool": ["defval, title", "布尔输入", 'input.bool(${1:true}, "${2:启用}")'],
    "input.source": ["defval, title", "数据源输入", 'input.source(${1:close}, "${2:数据源}")'],
    "input.string": ["defval, title", "文本输入", 'input.string("${1:}", "${2:文本}")'],
    "ta.sma": ["source, length", "简单移动平均", "ta.sma(${1:close}, ${2:14})"],
    "ta.ema": ["source, length", "指数移动平均", "ta.ema(${1:close}, ${2:14})"],
    "ta.rsi": ["source, length", "相对强弱指数", "ta.rsi(${1:close}, ${2:14})"],
    "ta.atr": ["length", "平均真实波幅", "ta.atr(${1:14})"],
    "ta.macd": ["source, fastlen, slowlen, siglen", "指数平滑异同移动平均", "ta.macd(${1:close}, ${2:12}, ${3:26}, ${4:9})"],
    "ta.crossover": ["source1, source2", "向上交叉", "ta.crossover(${1:fast}, ${2:slow})"],
    "ta.crossunder": ["source1, source2", "向下交叉", "ta.crossunder(${1:fast}, ${2:slow})"],
    "ta.highest": ["source, length", "最高值", "ta.highest(${1:high}, ${2:14})"],
    "ta.lowest": ["source, length", "最低值", "ta.lowest(${1:low}, ${2:14})"],
    "math.abs": ["number", "绝对值", "math.abs(${1:x})"],
    "math.max": ["number1, number2", "最大值", "math.max(${1:a}, ${2:b})"],
    "color.new": ["color, transp", "设置透明度", "color.new(${1:color.blue}, ${2:50})"],
    "request.security": ["symbol, timeframe, expression", "请求其他品种或周期的数据", 'request.security(${1:syminfo.tickerid}, "${2:D}", ${3:close})'],
  };
  const values = "open high low close volume time bar_index hl2 hlc3 ohlc4 barstate.islast barstate.isconfirmed syminfo.tickerid timeframe.period color.blue color.red color.green color.orange color.gray color.white".split(" ");

  function loadMonaco() {
    if (loading) return loading;
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = new URL("editor.css", base).href;
    const styles = new Promise((resolve, reject) => { css.onload = resolve; css.onerror = reject; });
    document.head.append(css);
    window.MonacoEnvironment = {
      ...window.MonacoEnvironment,
      getWorker: () => new Worker(new URL("editor.worker.js", base), { type: "module", name: "pine-editor" }),
    };
    loading = Promise.all([import(new URL("editor.js", base).href), styles]).then(([m]) => {
      registerLanguage(m);
      return m;
    }).catch(error => { loading = null; css.remove(); throw error; });
    return loading;
  }

  function registerLanguage(m) {
    const lang = m.languages;
    lang.register({ id: "pinejs", aliases: ["PineJS"] });
    lang.setLanguageConfiguration("pinejs", m.jsConfig);
    lang.setMonarchTokensProvider("pinejs", m.jsLanguage);
    lang.register({ id: "pine", aliases: ["Pine Script"], extensions: [".pine"] });
    const pairs = [["(", ")"], ["[", "]"], ['"', '"'], ["'", "'"]];
    lang.setLanguageConfiguration("pine", {
      comments: { lineComment: "//" }, brackets: pairs.slice(0, 2),
      autoClosingPairs: pairs.map(([open, close]) => ({ open, close })),
      indentationRules: { increaseIndentPattern: /^\s*(?:(?:if|else|switch|for|while|type|method)\b.*|.*=>)\s*$/, decreaseIndentPattern: /^\s*else\b/ },
    });
    lang.setMonarchTokensProvider("pine", {
      keywords: "and or not if else switch for to by in while break continue return var varip type method export import as bool int float string color array matrix map line label box table series simple const".split(" "),
      constants: ["true", "false", "na", ...values],
      tokenizer: { root: [
        [/\/\/@(?:version|description|function|param|returns|variable|field|type|enum|value)\b.*/, "annotation"],
        [/\/\/.*/, "comment"], [/"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?/, "string"],
        [/#[\da-fA-F]{6}(?:[\da-fA-F]{2})?\b/, "number.hex"],
        [/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/, "number"],
        [/[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*(?=\s*\()/, "function"],
        [/[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*/, { cases: { "@keywords": "keyword", "@constants": "constant", "@default": "identifier" } }],
        [/[()\[\]]/, "@brackets"], [/[+\-*/%=<>!?:]+/, "operator"],
      ] },
    });
    lang.registerCompletionItemProvider("pine", {
      triggerCharacters: ["."],
      provideCompletionItems(model, pos) {
        const typed = model.getLineContent(pos.lineNumber).slice(0, pos.column - 1).match(/[\w.]+$/)?.[0] || "";
        const range = { startLineNumber: pos.lineNumber, endLineNumber: pos.lineNumber, startColumn: pos.column - typed.length, endColumn: pos.column };
        const suggestions = Object.entries(signatures).map(([name, [args, detail, insertText]]) => ({
          label: name, kind: lang.CompletionItemKind.Function, detail: name + "(" + args + ") · " + detail,
          insertText, insertTextRules: lang.CompletionItemInsertTextRule.InsertAsSnippet, range,
        }));
        for (const name of values) suggestions.push({ label: name, kind: lang.CompletionItemKind.Variable, insertText: name, range });
        return { suggestions };
      },
    });
    lang.registerSignatureHelpProvider("pine", {
      signatureHelpTriggerCharacters: ["(", ","], signatureHelpRetriggerCharacters: [","],
      provideSignatureHelp(model, pos) {
        const current = model.getLineContent(pos.lineNumber).slice(0, pos.column - 1);
        const match = current.match(/([\w.]+)\(([^()]*)$/);
        if (!match || !Object.hasOwn(signatures, match[1])) return null;
        const [args, documentation] = signatures[match[1]];
        const parameters = args.split(", ").map(label => ({ label }));
        return { dispose() {}, value: { signatures: [{ label: match[1] + "(" + args + ")", documentation, parameters }],
          activeSignature: 0, activeParameter: Math.min(parameters.length - 1, match[2].split(",").length - 1) } };
      },
    });
    for (const [name, dark] of [["pine-dark", true], ["pine-light", false]]) {
      m.editor.defineTheme(name, { base: dark ? "vs-dark" : "vs", inherit: true,
        rules: [["function", dark ? "79B8FF" : "0451A5"], ["constant", dark ? "7AD1C5" : "08746D"],
          ["annotation", dark ? "91A1B2" : "5E7080"]].map(([token, foreground]) => ({ token, foreground })),
        colors: { "editor.background": dark ? "#131722" : "#FFFFFF" } });
    }
  }

  function attach(textarea, gutter, handlers = {}) {
    if (clients.has(textarea)) return clients.get(textarea);
    const area = textarea.parentElement;
    let monaco, editor, view, pending, syncing = false, wantsFocus = false, pendingFind = null;
    let currentId = "current";
    const scripts = new Map();
    let theme = textarea.closest("[data-theme]")?.dataset.theme === "light" ? "pine-light" : "pine-dark";
    const mode = text => /^\s*\/\/\s*@mode\s*=\s*pinejs\b/im.test(text.slice(0, 360)) ? "pinejs" : "pine";
    function updateGutter() {
      if (!editor && gutter) gutter.textContent = Array.from({ length: textarea.value.split("\n").length }, (_, i) => i + 1).join("\n");
    }
    function setTheme(value) {
      theme = (value === true || value === "light") ? "pine-light" : "pine-dark";
      if (monaco) monaco.editor.setTheme(theme);
    }
    function setScript(id, value) {
      const code = String(value ?? "");
      const key = String(id ?? "current");
      const old = scripts.get(currentId);
      if (old && key !== currentId && editor) old.view = editor.saveViewState();
      currentId = key;
      if (textarea.value !== code) textarea.value = code;
      if (!editor) { updateGutter(); return; }
      syncing = true;
      try {
        let record = scripts.get(key);
        if (!record) {
          record = { model: monaco.editor.createModel(code, mode(code)), view: null };
          record.model.updateOptions({ tabSize: 4, insertSpaces: true });
          scripts.set(key, record);
        } else if (record.model.getValue() !== code) {
          record.model.pushStackElement();
          record.model.pushEditOperations([], [{ range: record.model.getFullModelRange(), text: code }], () => null);
          record.model.pushStackElement();
          monaco.editor.setModelLanguage(record.model, mode(code));
        }
        if (editor.getModel() !== record.model) {
          editor.setModel(record.model);
          if (record.view) editor.restoreViewState(record.view);
        }
      } finally { syncing = false; }
    }
    function find(replace = false) {
      if (!editor) { pendingFind = replace; ensure(); return; }
      editor.focus();
      editor.trigger("pine", replace ? "editor.action.startFindReplaceAction" : "actions.find", null);
    }
    function ensure() {
      if (pending || editor || !area.getBoundingClientRect().height || !area.getBoundingClientRect().width) return;
      pending = loadMonaco().then(m => {
        monaco = m;
        view = document.createElement("div");
        view.className = "pine-monaco";
        view.style.cssText = "flex:1 1 0;min-width:0;min-height:0;overflow:hidden;height:100%;width:100%;";
        const fallbackFocused = document.activeElement === textarea;
        area.append(view);
        editor = m.editor.create(view, { model: null, theme, automaticLayout: true,
          minimap: { enabled: false }, lineNumbers: "on", lineNumbersMinChars: 3, glyphMargin: false,
          fontFamily: "Consolas, 'Liberation Mono', monospace", fontSize: 13, lineHeight: 20, tabSize: 4,
          padding: { top: 10, bottom: 8 }, scrollBeyondLastLine: false, folding: true, contextmenu: true,
          wordWrap: "off", autoIndent: "full", quickSuggestions: true, suggestOnTriggerCharacters: true,
          parameterHints: { enabled: true }, fixedOverflowWidgets: false, ariaLabel: "脚本代码" });
        setScript(currentId, textarea.value);
        editor.onDidChangeCursorPosition(({ position }) => handlers.onPosition?.(position.lineNumber, position.column));
        const cursor = editor.getPosition();
        if (cursor) handlers.onPosition?.(cursor.lineNumber, cursor.column);
        editor.onDidChangeModelContent(() => {
          if (syncing) return;
          const model = editor.getModel();
          const code = model.getValue();
          const language = mode(code);
          if (model.getLanguageId() !== language) m.editor.setModelLanguage(model, language);
          textarea.value = code;
          textarea.dispatchEvent(new Event("input", { bubbles: true }));
        });
        editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS,
          () => handlers.onSave ? handlers.onSave() : textarea.closest("aside, section, #tv-pine-editor-dock")?.querySelector("#pine-save-btn")?.click());
        editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.Enter,
          () => handlers.onRun ? handlers.onRun() : textarea.closest("aside, section, #tv-pine-editor-dock")?.querySelector("#pine-run-btn")?.click());
        textarea.style.display = "none";
        if (gutter) gutter.style.display = "none";
        editor.layout();
        if ((wantsFocus || fallbackFocused) && view.getBoundingClientRect().height) editor.focus();
        if (pendingFind !== null) { const replace = pendingFind; pendingFind = null; find(replace); }
      }).catch(error => {
        editor?.dispose();
        view?.remove();
        editor = null;
        textarea.style.display = "";
        if (gutter) gutter.style.display = "";
        console.warn("Pine editor resources unavailable; using the text editor.", error);
      }).finally(() => { pending = null; });
    }
    textarea.addEventListener("input", () => {
      if (editor && editor.getModel()?.getValue() !== textarea.value) setScript(currentId, textarea.value);
      updateGutter();
      handlers.onChange?.(textarea.value);
    });
    textarea.addEventListener("keydown", event => {
      if (event.isComposing || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      const callback = event.key === "Enter" ? handlers.onRun : event.key.toLowerCase() === "s" ? handlers.onSave : null;
      if (callback) { event.preventDefault(); event.stopPropagation(); callback(); }
    });
    textarea.addEventListener("selectionchange", () => {
      if (editor || !handlers.onPosition) return;
      const lines = textarea.value.slice(0, textarea.selectionStart).split("\n");
      handlers.onPosition(lines.length, lines.at(-1).length + 1);
    });
    updateGutter();
    const api = {
      setScript, getValue: () => textarea.value, setTheme, find,
      refresh() { setScript(currentId, textarea.value); ensure(); editor?.layout(); },
      layout() { ensure(); editor?.layout(); },
      focus() { wantsFocus = true; ensure(); if (editor) editor.focus(); else textarea.focus({ preventScroll: true }); },
      removeScript(id) {
        const key = String(id);
        const record = scripts.get(key);
        if (!record) return;
        if (editor?.getModel() === record.model) editor.setModel(null);
        record.model.dispose(); scripts.delete(key);
      },
    };
    clients.set(textarea, api);
    return api;
  }
  window.PineEditing = { attach };
})();
