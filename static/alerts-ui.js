(() => {
    'use strict';

    const endpoint = '/api/alerts';
    const pollMs = 5000;
    const priceFormat = new Intl.NumberFormat('zh-CN', {maximumSignificantDigits: 17});
    const timeFormat = new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    });

    let widget;
    let dialog;
    let toast;
    let toastTimeout;
    let formSymbol = '';
    let view = 'rules';
    let snapshot;
    let seenEvents;
    let readPending;
    let readVersion = 0;
    let writing = false;
    let renderedRows;

    function condition(item) {
        const direction = item.direction === 'above' ? '向上穿越' : '向下穿越';
        return direction + ' ' + priceFormat.format(item.price);
    }

    function time(seconds) {
        return timeFormat.format(new Date(seconds * 1000));
    }

    function chartSymbol() {
        const chart = widget.activeChart();
        const ticker = chart.symbolExt?.()?.ticker || '';
        const name = chart.symbol() || '';
        const symbol = name.includes(':') && !ticker.includes(':') ? name : ticker || name;
        return symbol === 'NO_DATA' ? '' : symbol;
    }

    function applyTheme(theme) {
        const value = String(theme || widget.getTheme()).toLowerCase();
        dialog.dataset.theme = value;
        toast.dataset.theme = value;
    }

    function setFeedback(message, error = false) {
        const field = dialog.querySelector('.chart-alert-feedback');
        field.textContent = message;
        field.dataset.error = String(error);
    }

    function showToast(events) {
        const event = events[0];
        const extra = events.length > 1 ? '，另有 ' + (events.length - 1) + ' 条触发记录' : '';
        toast.querySelector('strong').textContent = event.symbol + ' 警报已触发';
        toast.querySelector('p').textContent = condition(event) + '，触发价 ' +
            priceFormat.format(event.observedPrice) + extra;
        toast.hidden = false;
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => { toast.hidden = true; }, 15000);
    }

    async function api(url, payload) {
        const options = {cache: 'no-store', signal: AbortSignal.timeout(15000)};
        if (payload !== undefined) {
            options.method = 'POST';
            options.headers = {'Content-Type': 'application/json'};
            options.body = JSON.stringify(payload);
        }
        const response = await fetch(url, options);
        const result = await response.json();
        if (!response.ok || result.s !== 'ok') throw new Error(result.errmsg || 'HTTP ' + response.status);
        return result;
    }

    function refresh(afterWrite = false) {
        if (readPending && !afterWrite) return readPending;
        const version = ++readVersion;
        readPending = api(endpoint).then(data => {
            if (version !== readVersion) return;
            if (!Array.isArray(data.alerts) || !Array.isArray(data.events)) throw new Error('响应格式错误');
            if (seenEvents) {
                const fresh = data.events.filter(event => !seenEvents.has(event.id));
                if (fresh.length) showToast(fresh);
            }
            seenEvents = new Set(data.events.map(event => event.id));
            snapshot = data;
            dialog.querySelector('.chart-alert-read-error').textContent = '';
            renderList();
        }).catch(() => {
            if (version === readVersion) {
                dialog.querySelector('.chart-alert-read-error').textContent = '暂时无法读取警报，正在重试。';
                if (!snapshot) dialog.querySelector('.chart-alert-list').replaceChildren();
            }
        }).finally(() => {
            if (version === readVersion) readPending = null;
        });
        return readPending;
    }

    function textNode(tag, value, className) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        node.textContent = value;
        return node;
    }

    function createRow(item, history) {
        const row = document.createElement('li');
        const description = document.createElement('div');
        const heading = document.createElement('div');
        heading.className = 'chart-alert-row-heading';
        heading.append(textNode('strong', item.symbol));
        if (!history) {
            const status = item.status === 'triggered' ? '已触发' : (item.lastObservedAt ? '监测中' : '等待报价');
            heading.append(textNode('span', status, 'chart-alert-rule-status'));
        }
        description.append(heading, textNode('p', condition(item)));
        const detail = history
            ? '触发价 ' + priceFormat.format(item.observedPrice) + ' · ' + time(item.triggeredAt)
            : (item.status === 'triggered' ? '触发于 ' + time(item.triggeredAt) : '创建于 ' + time(item.createdAt));
        description.append(textNode('small', detail));
        row.append(description);
        if (!history) {
            const remove = textNode('button', '删除', 'chart-alert-delete');
            remove.type = 'button';
            remove.dataset.id = item.id;
            remove.setAttribute('aria-label', '删除 ' + item.symbol + ' ' + condition(item) + ' 警报');
            remove.disabled = writing;
            row.append(remove);
        }
        return row;
    }

    function renderList() {
        if (!dialog.open) return;
        const history = view === 'history';
        for (const button of dialog.querySelectorAll('[data-view]')) {
            button.setAttribute('aria-pressed', String(button.dataset.view === view));
        }
        const list = dialog.querySelector('.chart-alert-list');
        if (!snapshot) {
            if (!dialog.querySelector('.chart-alert-read-error').textContent) {
                list.replaceChildren(textNode('li', '正在读取警报…', 'chart-alert-empty'));
            }
            return;
        }
        const items = history ? snapshot.events : [...snapshot.alerts].sort((a, b) => b.createdAt - a.createdAt);
        // Keep focused controls in place when background quotes change but the displayed rows do not.
        const stamp = JSON.stringify([view, items.map(item => [
            item.id, item.symbol, item.direction, item.price, item.status, item.createdAt,
            Boolean(item.lastObservedAt), item.triggeredAt, item.observedPrice
        ])]);
        if (stamp === renderedRows) return;
        renderedRows = stamp;
        const focusedId = document.activeElement?.dataset.id;
        const rows = items.map(item => createRow(item, history));
        if (!rows.length) rows.push(textNode('li', history ? '暂无触发记录' : '暂无警报', 'chart-alert-empty'));
        list.replaceChildren(...rows);
        if (focusedId) {
            const matching = [...list.querySelectorAll('[data-id]')].find(button => button.dataset.id === focusedId);
            (matching || dialog.querySelector('[data-view="rules"]')).focus({preventScroll: true});
        }
    }

    function lockForm(busy) {
        writing = busy;
        dialog.querySelector('fieldset').disabled = busy || !formSymbol;
        dialog.querySelector('[type="submit"]').disabled = busy || !formSymbol;
        for (const button of dialog.querySelectorAll('[data-id]')) button.disabled = busy;
    }

    async function save(payload, remove = false) {
        if (writing) return;
        lockForm(true);
        setFeedback('');
        try {
            await api(remove ? endpoint + '/delete' : endpoint, payload);
            setFeedback(remove ? '警报已删除。' : '警报已创建。');
            if (!remove) dialog.querySelector('[name="price"]').value = '';
        } catch (error) {
            setFeedback('无法确认' + (remove ? '删除' : '创建') + '结果。请检查警报列表。' +
                (error.message ? '（' + error.message + '）' : ''), true);
        } finally {
            await refresh(true);
            lockForm(false);
        }
    }

    function buildControls() {
        dialog = document.createElement('dialog');
        dialog.id = 'chart-alert-dialog';
        dialog.setAttribute('aria-labelledby', 'chart-alert-title');
        dialog.innerHTML = `
          <header><h2 id="chart-alert-title">价格警报</h2>
            <button class="chart-alert-close" type="button" aria-label="关闭警报窗口">×</button></header>
          <div class="chart-alert-body">
            <div class="chart-alert-toast-slot"></div>
            <form novalidate>
              <div class="chart-alert-symbol"><span>当前品种</span><strong></strong></div>
              <fieldset>
                <div class="chart-alert-field"><label for="chart-alert-direction">条件</label><select id="chart-alert-direction" name="direction">
                  <option value="above">向上穿越</option><option value="below">向下穿越</option>
                </select></div>
                <div class="chart-alert-field"><label for="chart-alert-price">触发价格</label><input id="chart-alert-price" name="price" type="number" step="any" min="0" inputmode="decimal" placeholder="输入价格" required></div>
              </fieldset>
              <p class="chart-alert-hint">服务器约每 10 秒检查一次报价，价格穿越目标时触发一次。关闭页面后仍会监测。</p>
              <button type="submit" class="chart-alert-create">创建警报</button>
              <p role="status" class="chart-alert-feedback"></p>
            </form>
            <div class="chart-alert-views" role="group" aria-label="警报列表">
              <button type="button" data-view="rules">全部警报</button>
              <button type="button" data-view="history">触发记录</button>
            </div>
            <p role="status" class="chart-alert-read-error"></p>
            <ul class="chart-alert-list"></ul>
          </div>`;
        toast = document.createElement('aside');
        toast.id = 'chart-alert-toast';
        toast.hidden = true;
        toast.innerHTML = `<div role="status"><strong></strong><p></p></div>
          <button class="chart-alert-details" type="button">查看记录</button>
          <button class="chart-alert-dismiss" type="button" aria-label="关闭提醒">×</button>`;
        document.body.append(dialog, toast);

        dialog.querySelector('.chart-alert-close').onclick = () => dialog.close();
        dialog.addEventListener('click', event => {
            if (event.target !== dialog) return;
            const box = dialog.getBoundingClientRect();
            if (event.clientX < box.left || event.clientX > box.right ||
                event.clientY < box.top || event.clientY > box.bottom) dialog.close();
        });
        dialog.addEventListener('close', () => {
            if (!dialog.open) document.body.append(toast);
        });
        dialog.querySelector('form').onsubmit = event => {
            event.preventDefault();
            if (writing || !formSymbol) return;
            const input = dialog.querySelector('[name="price"]');
            const price = input.valueAsNumber;
            if (!Number.isFinite(price) || price <= 0) {
                setFeedback('请输入大于 0 的触发价格。', true);
                input.focus();
                return;
            }
            save({symbol: formSymbol, direction: dialog.querySelector('[name="direction"]').value, price});
        };
        dialog.querySelector('.chart-alert-views').onclick = event => {
            const button = event.target.closest('button[data-view]');
            if (button) { view = button.dataset.view; renderList(); }
        };
        dialog.querySelector('.chart-alert-list').onclick = event => {
            const button = event.target.closest('button[data-id]');
            if (button && !writing) save({id: button.dataset.id}, true);
        };
        toast.querySelector('.chart-alert-dismiss').onclick = () => { toast.hidden = true; };
        toast.querySelector('.chart-alert-details').onclick = () => {
            toast.hidden = true;
            open(widget, 'history');
            dialog.querySelector('[data-view="history"]').focus();
        };
    }

    function attach(nextWidget) {
        if (!dialog) {
            buildControls();
            setInterval(refresh, pollMs);
            document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
        }
        if (widget !== nextWidget) {
            widget?.unsubscribe?.('chart_theme_changed', applyTheme);
            widget = nextWidget;
            widget.subscribe('chart_theme_changed', applyTheme);
            applyTheme(widget.getTheme());
            refresh();
        }
    }

    function open(nextWidget, selectedView = 'rules') {
        attach(nextWidget);
        view = selectedView;
        if (!dialog.open) {
            formSymbol = chartSymbol();
            dialog.querySelector('.chart-alert-symbol strong').textContent = formSymbol || '暂无品种';
            if (!writing) {
                dialog.querySelector('form').reset();
                setFeedback(formSymbol ? '' : '接入报价并选择品种后即可创建价格警报。');
            }
            lockForm(writing);
            dialog.querySelector('.chart-alert-toast-slot').append(toast);
            dialog.showModal();
            dialog.querySelector(formSymbol ? '[name="price"]' : '[data-view="rules"]').focus();
        }
        renderList();
        refresh();
    }

    window.ChartAlerts = {attach, open};
})();
