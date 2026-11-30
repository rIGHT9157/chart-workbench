(function (root) {
  'use strict';

  const day = 86400;
  const normalize = raw => /^[DWM]$/.test(raw) ? '1' + raw : String(raw);
  const copy = bar => ({ ...bar });

  function interval(raw) {
    const value = normalize(raw);
    const match = /^(\d+)([SDWM]?)$/.exec(value);
    if (!match || Number(match[1]) < 1) throw Error('此周期无法回放');
    const count = Number(match[1]), unit = match[2];
    const seconds = count * ({ S: 1, '': 60, D: day, W: 7 * day, M: 31 * day })[unit];
    function end(start) {
      if (unit !== 'M') return start + seconds;
      const date = new Date(start * 1000);
      return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1) / 1000;
    }
    return { value, unit, count, seconds, end };
  }

  async function request(path, params, signal) {
    const response = await fetch('/udf/' + path + '?' + new URLSearchParams(params), { signal, cache: 'no-store' });
    if (!response.ok) throw Error('行情服务返回 HTTP ' + response.status);
    const result = await response.json();
    if (result.s === 'error') throw Error(result.errmsg || '行情请求失败');
    return result;
  }

  function unpack(result) {
    if (result.s === 'no_data') return [];
    if (result.s !== 'ok' || !Array.isArray(result.t)) throw Error('历史行情格式有误');
    const bars = new Map();
    result.t.forEach((seconds, i) => {
      const raw = [seconds, result.o?.[i], result.h?.[i], result.l?.[i], result.c?.[i]];
      if (!raw.every(Number.isFinite) || seconds <= 0) throw Error('历史 K 线缺少有效价格或时间');
      bars.set(seconds, { time: seconds * 1000, open: raw[1], high: raw[2], low: raw[3], close: raw[4], volume: result.v?.[i] ?? 0 });
    });
    return [...bars.values()].sort((a, b) => a.time - b.time);
  }

  function sourceFor(info, target, chart, signal, read) {
    const supported = (info.supported_resolutions || []).map(normalize);
    const direct = supported.includes(target.value);
    const field = ({ S: 'seconds', '': 'intraday', D: 'daily', W: 'weekly', M: 'monthly' })[target.unit] + '_multipliers';
    const divisor = (info[field] || []).map(Number).filter(n => n > 0 && target.count % n === 0).sort((a, b) => b - a)[0];
    if (!direct && !divisor) throw Error('行情源不支持此商品的回放周期');
    const base = direct ? target.value : String(divisor) + target.unit;
    const factor = direct ? 1 : target.count / divisor;
    function bucket(seconds) {
      if (factor === 1) return seconds;
      if (target.unit === 'M') {
        const date = new Date(seconds * 1000), month = date.getUTCFullYear() * 12 + date.getUTCMonth();
        const first = month - month % target.count;
        return Date.UTC(Math.floor(first / 12), first % 12, 1) / 1000;
      }
      if (target.unit === 'D' && target.count > 1) throw Error('此多日周期尚不支持回放，请选择日线或其他周期');
      const start = chart.endOfPeriodToBarTime(seconds + 1);
      if (!Number.isFinite(start) || start > seconds) throw Error('无法取得此周期的交易时段');
      return start;
    }
    function group(bars) {
      if (factor === 1) return bars;
      const output = [];
      for (const bar of bars) {
        const time = bucket(bar.time / 1000) * 1000, previous = output.at(-1);
        if (!previous || previous.time !== time) output.push({ ...bar, time });
        else {
          previous.high = Math.max(previous.high, bar.high);
          previous.low = Math.min(previous.low, bar.low);
          previous.close = bar.close;
          previous.volume += bar.volume;
        }
      }
      return output;
    }
    return async function history(from, to, countBack = 0) {
      if (to <= 0 || (!countBack && from >= to)) return [];
      const params = { symbol: info.ticker, resolution: base, from, to };
      if (countBack) params.countback = Math.min((countBack + (factor > 1 ? 1 : 0)) * factor, 20000);
      const bars = unpack(await read('history', params, signal)).filter(bar => bar.time < to * 1000 && (countBack || bar.time >= from * 1000));
      const grouped = group(bars);
      // A count-back page can begin in the middle of a locally composed candle.
      if (factor > 1 && bars.length && grouped[0].time !== bars[0].time) grouped.shift();
      return countBack ? grouped.slice(-countBack) : grouped;
    };
  }

  async function createSession(info, resolution, chart, start, now, signal, read = request) {
    const target = interval(resolution), history = sourceFor(info, target, chart, signal, read);
    const seed = await history(0, start + 1, 4);
    const isClosed = (bar, following, horizon) => target.end(bar.time / 1000) <= horizon || (following && following.time <= horizon * 1000);
    let current = seed.filter((bar, i) => isClosed(bar, seed[i + 1], start)).at(-1);
    if (!current) throw Error('起点之前没有已收盘的 K 线，请选择更晚的时间');
    const revealed = new Map([[current.time, current]]), listeners = new Map();
    let upcoming = [], exhausted = false;

    async function next() {
      if (upcoming.length) return upcoming.shift();
      if (exhausted) return null;
      let lower = current.time / 1000;
      let span = Math.max(1, Math.min(target.seconds * 48, 366 * day));
      let pending;
      while (lower < now) {
        const upper = Math.min(now + 1, lower + span);
        const fetched = await history(lower, upper);
        const unique = new Map();
        if (pending) unique.set(pending.time, pending);
        for (const bar of fetched) if (bar.time > current.time) unique.set(bar.time, bar);
        const sorted = [...unique.values()].sort((a, b) => a.time - b.time);
        const horizon = Math.min(now, upper);
        upcoming = sorted.filter((bar, i) => isClosed(bar, sorted[i + 1], horizon));
        if (upcoming.length) return upcoming.shift();
        pending = sorted.at(-1);
        if (upper > now) break;
        // Re-read a partial bucket from its start so its full OHLC is used on the next page.
        lower = pending ? pending.time / 1000 : upper;
        span = Math.min(Math.max(span * 2, target.seconds * 2), Math.max(target.seconds * 96, 14 * day));
      }
      exhausted = true;
      return null;
    }

    const field = ({ S: 'seconds', '': 'intraday', D: 'daily', W: 'weekly', M: 'monthly' })[target.unit] + '_multipliers';
    const symbol = { ...info, [field]: [String(target.count)], supported_resolutions: [target.value], data_status: 'endofday' };
    const matches = (name) => [info.name, info.full_name, info.ticker].filter(Boolean).some(s => s.toUpperCase() === String(name).toUpperCase());
    const feed = {
      onReady(cb) { setTimeout(() => cb({ supported_resolutions: [target.value], supports_marks: false, supports_timescale_marks: false, supports_time: true }), 0); },
      resolveSymbol(name, ok, fail) { setTimeout(() => matches(name) ? ok({ ...symbol }) : fail('unknown_symbol'), 0); },
      searchSymbols(query, exchange, type, done) { setTimeout(() => done([]), 0); },
      getServerTime(done) { setTimeout(() => done(Math.min(now, target.end(current.time / 1000))), 0); },
      getQuotes(names, done) { setTimeout(() => done([]), 0); },
      subscribeQuotes() {}, unsubscribeQuotes() {},
      async getBars(requested, raw, period, done, fail) {
        try {
          if (!matches(requested.ticker || requested.name) || normalize(raw) !== target.value) return done([], { noData: true });
          const last = current, max = last.time, until = Math.min(period.to, now + 1, target.end(max / 1000));
          const count = Math.max(0, Math.ceil(period.countBack || 0));
          const from = count ? 0 : Math.max(0, period.from);
          const bars = new Map((await history(from, until, count)).map(bar => [bar.time, bar]));
          for (const [time, bar] of revealed) if (time <= max && time < period.to * 1000 && (count || time >= from * 1000)) bars.set(time, bar);
          const ordered = [...bars.values()].filter(bar => bar.time <= max && bar.time < period.to * 1000).sort((a, b) => a.time - b.time);
          const visible = count ? ordered.slice(-count) : ordered;
          if (!signal.aborted) done(visible.map(copy), { noData: visible.length === 0 });
        } catch (error) { if (!signal.aborted) fail(error.message); }
      },
      subscribeBars(requested, raw, callback, id) {
        if (matches(requested.ticker || requested.name) && normalize(raw) === target.value) listeners.set(id, callback);
      },
      unsubscribeBars(id) { listeners.delete(id); }
    };
    return {
      feed, get current() { return current; }, get subscribed() { return listeners.size > 0; },
      async step() {
        const bar = await next();
        if (!bar || signal.aborted) return null;
        current = bar;
        revealed.set(bar.time, bar);
        if (revealed.size > 1500) revealed.delete(revealed.keys().next().value);
        for (const callback of listeners.values()) callback(copy(bar));
        return bar;
      }
    };
  }

  const formatters = new Map();
  function wallTime(epoch, zone) {
    if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
    const p = Object.fromEntries(formatters.get(zone).formatToParts(epoch * 1000).map(item => [item.type, item.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
  }
  function parseWall(value, zone) {
    const wanted = value.length === 16 ? value + ':00' : value;
    const asUtc = Date.parse(wanted + 'Z') / 1000;
    if (!Number.isFinite(asUtc)) throw Error('请选择有效的起点日期和时间');
    let instant = asUtc;
    for (let i = 0; i < 4; i++) {
      const observed = Date.parse(wallTime(instant, zone) + 'Z') / 1000;
      instant += asUtc - observed;
    }
    if (wallTime(instant, zone) !== wanted) throw Error('此时间在所选时区不存在');
    return wallTime(instant - 3600, zone) === wanted ? instant - 3600 : instant;
  }

  const style = `
  .chart-replay {--bg:#131722;--surface:#1e222d;--text:#d1d4dc;--muted:#9da4b4;--line:#383e4d;--accent:#2962ff;color-scheme:dark;box-sizing:border-box;position:fixed;inset:0;margin:0;width:100%;max-width:none;height:100%;max-height:none;padding:0;border:0;background:var(--bg);color:var(--text);font:14px/1.4 system-ui,sans-serif;overflow:hidden}
  .chart-replay[data-theme=light] {--bg:#fff;--surface:#f6f7f9;--text:#202430;--muted:#545b69;--line:#cbd0d9;color-scheme:light}
  .chart-replay[open] {display:flex;flex-direction:column}
  .chart-replay::backdrop{background:var(--bg)}
  .chart-replay .toolbar,.chart-replay .commands {box-sizing:border-box;display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:8px 12px;background:var(--surface);border-bottom:1px solid var(--line)}
  .chart-replay h2 {font-size:17px;margin:0}.chart-replay .instrument,.chart-replay .message {color:var(--muted)}.chart-replay .exit {margin-left:auto}
  .chart-replay .commands label {display:flex;align-items:center;gap:5px}.chart-replay input,.chart-replay select,.chart-replay button {font:inherit;color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:5px 9px;min-height:32px;box-sizing:border-box}
  .chart-replay button {cursor:pointer}.chart-replay button:disabled {opacity:.48;cursor:default}.chart-replay .start {background:var(--accent);color:white;border-color:var(--accent)}.chart-replay :focus-visible {outline:2px solid #5789ff;outline-offset:2px}
  .chart-replay .stage {position:relative;flex:1;min-height:0}.chart-replay .stage:empty:before {content:attr(data-prompt);position:absolute;inset:0;display:grid;place-items:center;color:var(--muted)}.chart-replay .stage>div {width:100%;height:100%}.chart-replay .message {min-height:20px;padding:5px 12px;border-bottom:1px solid var(--line)}
  @media(max-width:680px){.chart-replay .toolbar,.chart-replay .commands{gap:6px;padding:6px}.chart-replay .commands label:first-child{flex-wrap:wrap}.chart-replay input,.chart-replay select,.chart-replay button{padding:4px 6px}}`;

  let active;
  function open(widget, doc = document) {
    if (active) return active;
    const chart = widget.activeChart(), symbol = chart.symbolExt();
    const name = symbol?.ticker || chart.symbol() || '', resolution = normalize(chart.resolution());
    const exchange = symbol?.exchange || (name.includes(':') ? name.split(':')[0] : '');
    const chartTimezone = chart.getTimezoneApi().getTimezone().id;
    let zone = chartTimezone === 'exchange' ? symbol?.timezone : chartTimezone;
    try { wallTime(Math.floor(Date.now() / 1000), zone || 'UTC'); } catch { zone = 'UTC'; }
    zone ||= 'UTC';
    const theme = String(widget.getTheme()).toLowerCase() === 'light' ? 'light' : 'dark';
    const dialog = doc.createElement('dialog');
    dialog.className = 'chart-replay'; dialog.dataset.theme = theme; dialog.setAttribute('aria-labelledby', 'chart-replay-heading');
    dialog.innerHTML = `<style>${style}</style><div class="toolbar"><h2 id="chart-replay-heading">K 线回放</h2><span class="instrument"></span><button type="button" class="exit">退出回放</button></div>
      <div class="commands"><label><span class="zone"></span><input type="datetime-local" step="1" required></label><button type="button" class="start">开始回放</button>
      <button type="button" class="step" title="下一根（→）" disabled>下一根</button><button type="button" class="play" title="播放或暂停（空格）" disabled>播放</button>
      <label>速度<select aria-label="回放速度"><option value="2000">0.5×</option><option value="1000" selected>1×</option><option value="500">2×</option><option value="250">4×</option></select></label></div>
      <div class="message" role="status" aria-live="polite"></div><div class="stage"></div>`;
    const el = selector => dialog.querySelector(selector);
    const input = el('input'), start = el('.start'), step = el('.step'), play = el('.play'), speed = el('select'), message = el('.message'), stage = el('.stage');
    const now = Math.floor(Date.now() / 1000);
    el('.instrument').textContent = name + ' · ' + resolution;
    el('.zone').textContent = `起点（${zone}）`;
    input.max = wallTime(now, zone);
    input.value = wallTime(now - Math.min(2 * 366 * day, interval(resolution).seconds * 60), zone);
    let template, studyWarning = '';
    try { template = chart.createStudyTemplate({ saveSymbol: false, saveInterval: false }); } catch { studyWarning = ' · 当前指标模板无法读取'; }
    const liveFrame = doc.querySelector('#tv_chart_container iframe');
    // Reuse the running Pine constructors. Invoking the editor's registration hook again would overwrite its live PineJS reference.
    const custom = (liveFrame?.contentWindow?.JSServer?.studyLibrary || []).filter(item => item.metainfo?.is_custom_study);
    let controller, replayWidget, session, ready = false, busy = false, playing = false, timer, generation = 0, ended = false;
    function status(text) { message.textContent = text + studyWarning; }
    function controls() { step.disabled = !ready || busy || ended || playing; play.disabled = !ready || ended; play.textContent = playing ? '暂停' : '播放'; }
    function pause() { playing = false; clearTimeout(timer); controls(); }
    function teardown() {
      generation++; pause(); controller?.abort();
      if (replayWidget) { try { replayWidget.remove(); } catch {} }
      replayWidget = null; session = null; ready = busy = ended = false; controls(); stage.replaceChildren();
    }
    function close() { if (active?.dialog !== dialog) return; teardown(); active = null; dialog.close(); dialog.remove(); }
    function position() { status('当前 K 线　' + wallTime(session.current.time / 1000, zone).replace('T', ' ') + '　' + zone); }
    async function advance() {
      if (!ready || busy || ended) return;
      const version = generation;
      busy = true; controls();
      try {
        const bar = await session.step();
        if (version !== generation) return;
        if (!bar) { ended = true; pause(); status('已到可回放行情末端'); }
        else position();
      } catch (error) { if (version === generation) { pause(); status('读取下一根失败，可重试：' + error.message); } }
      finally { if (version === generation) { busy = false; controls(); if (playing) schedule(); } }
    }
    function schedule() { clearTimeout(timer); timer = setTimeout(advance, Number(speed.value)); }
    function toggle() { if (!ready || ended) return; if (playing) return pause(); playing = true; controls(); if (!busy) schedule(); }
    function keys(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.target?.closest?.('input,select,textarea,[contenteditable=true]') || event.repeat) return;
      if (event.key === 'ArrowRight' && !playing) { event.preventDefault(); event.stopPropagation(); advance(); }
      if (event.code === 'Space' && !event.target?.closest?.('button')) { event.preventDefault(); event.stopPropagation(); toggle(); }
    }
    async function startRun() {
      let chosen;
      try { chosen = parseWall(input.value, zone); if (chosen <= 0) throw Error('请选择有效的历史起点'); }
      catch (error) { status(error.message); input.focus(); return; }
      teardown(); const version = generation; controller = new AbortController(); const signal = controller.signal;
      status('正在读取历史 K 线…');
      try {
        const [info, horizon] = await Promise.all([request('symbols', { symbol: name }, signal), request('time', exchange ? {exchange} : {}, signal)]);
        if (!Number.isSafeInteger(horizon) || horizon <= 0) throw Error('交易所校时暂时不可用');
        input.max = wallTime(horizon, zone);
        if (chosen >= horizon) throw Error('起点必须早于交易所当前时间');
        const replay = await createSession(info, resolution, chart, chosen, horizon, signal);
        if (version !== generation) return;
        session = replay;
        const container = doc.createElement('div'); stage.append(container);
        const instance = replayWidget = new root.TradingView.widget({ container, autosize: true, library_path: '/charting_library/', locale: 'zh', symbol: info.ticker, interval: resolution, theme, timezone: chartTimezone,
          datafeed: replay.feed, custom_indicators_getter: () => Promise.resolve(custom.map(study => ({ ...study, metainfo: JSON.parse(JSON.stringify(study.metainfo)) }))),
          settings_adapter: { initialSettings: {}, setValue() {}, removeValue() {} },
          disabled_features: ['header_widget','timeframes_toolbar','symbol_search_hot_key','use_localstorage_for_settings','save_chart_properties_to_local_storage','create_volume_indicator_by_default','countdown','trading_account_manager','open_account_manager','show_order_panel_on_start','show_trading_notifications_history'],
          enabled_features: ['seconds_resolution','custom_resolutions'], overrides: { 'mainSeriesProperties.showCountdown': false } });
        instance.onChartReady(() => {
          if (version !== generation) return;
          const a = instance.activeChart();
          try { if (template) a.applyStudyTemplate(template); } catch { studyWarning = ' · 部分指标未能载入'; }
          stage.querySelector('iframe')?.contentDocument?.addEventListener('keydown', keys, true);
          a.dataReady(() => { if (version === generation) { ready = true; start.textContent = '重新开始'; position(); controls(); } });
        });
      } catch (error) { if (version === generation) { teardown(); status('无法开始回放：' + error.message); } }
    }
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('keydown', keys); el('.exit').onclick = close; start.onclick = startRun; step.onclick = advance; play.onclick = toggle;
    speed.onchange = () => { if (playing && !busy) schedule(); };
    const empty = !name || name === 'NO_DATA';
    stage.dataset.prompt = empty ? '' : '选择历史起点后开始回放';
    if (empty) {
      message.textContent = '接入历史 K 线并选择品种后即可开始回放。';
      input.disabled = start.disabled = speed.disabled = true;
    }
    active = { dialog, close }; doc.body.append(dialog); dialog.showModal();
    (empty ? el('.exit') : input).focus();
    return active;
  }

  root.ChartReplay = { open };
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSession, interval, parseWall, wallTime };
})(typeof window !== 'undefined' ? window : globalThis);
