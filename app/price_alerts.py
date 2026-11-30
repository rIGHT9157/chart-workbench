"""Persistent, one-shot alerts from sampled market quotes."""

import math
import sqlite3
import threading
import time
from collections import deque
from contextlib import closing, contextmanager
from pathlib import Path
from uuid import uuid4


RULE_LIMIT = 100
SYMBOL_LIMIT_PER_VENUE = 8
EVENT_LIMIT = 100
POLL_INTERVAL = 10


class AlertError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def positive_number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise ValueError("invalid number")
    number = float(value)
    if not math.isfinite(number) or number <= 0:
        raise ValueError("invalid number")
    return number


class PriceAlerts:
    def __init__(self, database, udf_response, poll_interval=POLL_INTERVAL):
        self.database = Path(database)
        self.udf_response = udf_response
        self.poll_interval = poll_interval
        self._create_gate = threading.Lock()
        self._requests = deque()
        self._stop = threading.Event()
        self._worker = None

    @contextmanager
    def _transaction(self, write=False):
        with closing(sqlite3.connect(self.database, timeout=5)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db

    def initialize(self):
        self.database.parent.mkdir(parents=True, exist_ok=True)
        with self._transaction(write=True) as db:
            db.execute("""CREATE TABLE IF NOT EXISTS alerts (
                id TEXT PRIMARY KEY, symbol TEXT NOT NULL, direction TEXT NOT NULL,
                price REAL NOT NULL, status TEXT NOT NULL, createdAt INTEGER NOT NULL,
                lastObservedPrice REAL NOT NULL, lastObservedAt INTEGER NOT NULL,
                sourceTime REAL, triggeredAt INTEGER)""")
            db.execute("""CREATE TABLE IF NOT EXISTS alert_events (
                sequence INTEGER PRIMARY KEY, id TEXT NOT NULL, alertId TEXT NOT NULL,
                symbol TEXT NOT NULL, direction TEXT NOT NULL, price REAL NOT NULL,
                observedPrice REAL NOT NULL, triggeredAt INTEGER NOT NULL)""")

    def start(self):
        self.initialize()
        self._worker = threading.Thread(target=self._monitor, name="price-alerts", daemon=True)
        self._worker.start()

    def stop(self):
        self._stop.set()
        if self._worker:
            self._worker.join(timeout=0.5)

    def list(self):
        with self._transaction() as db:
            alerts = db.execute("""SELECT id, symbol, direction, price, status, createdAt,
                lastObservedPrice, lastObservedAt, triggeredAt FROM alerts ORDER BY rowid DESC""")
            events = db.execute("""SELECT id, alertId, symbol, direction, price, observedPrice,
                triggeredAt FROM alert_events ORDER BY sequence DESC""")
            return {"s": "ok", "alerts": [dict(row) for row in alerts],
                    "events": [dict(row) for row in events], "pollInterval": self.poll_interval}

    def _existing_or_check_limits(self, db, symbol, direction, price):
        existing = db.execute("""SELECT id, symbol, direction, price, status, createdAt,
            lastObservedPrice, lastObservedAt, triggeredAt FROM alerts WHERE
            symbol=? AND direction=? AND price=? AND status='active'""", (symbol, direction, price)).fetchone()
        if existing:
            return dict(existing)
        if db.execute("SELECT count(*) FROM alerts").fetchone()[0] >= RULE_LIMIT:
            raise AlertError(f"最多可保存 {RULE_LIMIT} 条提醒，请先删除旧提醒。", 409)
        venue = symbol.rpartition(":")[0]
        symbols = {row[0] for row in db.execute("SELECT DISTINCT symbol FROM alerts WHERE status='active'")
                   if row[0].rpartition(":")[0] == venue}
        if symbol not in symbols and len(symbols) >= SYMBOL_LIMIT_PER_VENUE:
            raise AlertError(f"每个行情源最多同时监测 {SYMBOL_LIMIT_PER_VENUE} 个标的。", 409)

    def _resolve(self, name):
        if name == "NO_DATA":
            raise AlertError("尚未连接行情源，无法创建价格警报。", 503)
        try:
            info = self.udf_response("symbols", {"symbol": [name]})
            ticker = info.get("ticker") or info.get("name")
        except Exception:
            raise AlertError("暂时无法取得品种信息，请稍后再试。", 503) from None
        if info.get("s") == "error" or not isinstance(ticker, str) or not 0 < len(ticker) <= 80 or "," in ticker:
            raise AlertError("找不到这个行情代码。")
        return ticker

    def _samples(self, symbols):
        try:
            result = self.udf_response("quotes", {"symbols": [",".join(symbols)]})
            if result.get("s") != "ok" or not isinstance(result.get("d"), list):
                return {}
        except Exception:
            return {}
        samples = {}
        for row in result["d"]:
            if not isinstance(row, dict) or row.get("s") != "ok" or not isinstance(row.get("v"), dict):
                continue
            values = row["v"]
            symbol = row.get("n") or values.get("original_name")
            if not isinstance(symbol, str) or symbol not in symbols:
                continue
            if values.get("original_name", symbol) != symbol:
                continue
            try:
                price = positive_number(values.get("lp"))
                source_time = values.get("lp_time")
                if source_time is not None:
                    source_time = positive_number(source_time)
            except (ValueError, OverflowError):
                continue
            samples[symbol] = (price, source_time)
        return samples

    def create(self, body):
        if not isinstance(body, dict) or body.get("direction") not in ("above", "below"):
            raise AlertError("请选择向上或向下穿越。")
        raw = body.get("symbol")
        if not isinstance(raw, str) or not 0 < len(raw.strip()) <= 80:
            raise AlertError("行情代码无效。")
        try:
            price = positive_number(body.get("price"))
        except (ValueError, OverflowError):
            raise AlertError("目标价必须是大于零的有限数值。") from None
        direction = body["direction"]
        if not self._create_gate.acquire(blocking=False):
            raise AlertError("正在验证另一条提醒，请稍后再试。", 429)
        try:
            now = time.monotonic()
            while self._requests and self._requests[0] <= now - 60:
                self._requests.popleft()
            if len(self._requests) >= 20:
                raise AlertError("创建提醒过于频繁，请稍后再试。", 429)
            self._requests.append(now)
            symbol = self._resolve(raw.strip())
            with self._transaction() as db:
                existing = self._existing_or_check_limits(db, symbol, direction, price)
                if existing:
                    return {"s": "ok", "alert": existing}
            sample = self._samples([symbol]).get(symbol)
            if sample is None:
                raise AlertError("无法取得这个品种的有效报价，价格警报尚未创建。", 503)
            baseline, source_time = sample
            stamp = int(time.time())
            rule = {"id": str(uuid4()), "symbol": symbol, "direction": direction,
                    "price": price, "status": "active", "createdAt": stamp,
                    "lastObservedPrice": baseline, "lastObservedAt": stamp, "triggeredAt": None}
            with self._transaction(write=True) as db:
                existing = self._existing_or_check_limits(db, symbol, direction, price)
                if existing:
                    return {"s": "ok", "alert": existing}
                db.execute("""INSERT INTO alerts (id,symbol,direction,price,status,createdAt,
                    lastObservedPrice,lastObservedAt,sourceTime,triggeredAt)
                    VALUES (:id,:symbol,:direction,:price,:status,:createdAt,
                    :lastObservedPrice,:lastObservedAt,:sourceTime,:triggeredAt)""",
                           {**rule, "sourceTime": source_time})
                return {"s": "ok", "alert": rule}
        finally:
            self._create_gate.release()

    def delete(self, body):
        if not isinstance(body, dict) or not isinstance(body.get("id"), str) or not 0 < len(body["id"]) <= 64:
            raise AlertError("提醒 ID 无效。")
        with self._transaction(write=True) as db:
            db.execute("DELETE FROM alerts WHERE id=?", (body["id"],))
        return {"s": "ok"}

    def _active(self):
        with self._transaction() as db:
            rules = db.execute("SELECT symbol,id FROM alerts WHERE status='active' ORDER BY symbol")
            grouped = {}
            for row in rules:
                grouped.setdefault(row["symbol"], []).append(row["id"])
            return grouped

    def _observe(self, symbol, ids, observed_price, source_time):
        # Only apply to the rules that existed when this quote request began.
        stamp = int(time.time())
        with self._transaction(write=True) as db:
            slots = ",".join("?" for _ in ids)
            rules = db.execute(f"""SELECT id,direction,price,lastObservedPrice,sourceTime FROM alerts
                WHERE symbol=? AND status='active' AND id IN ({slots})""", [symbol, *ids]).fetchall()
            for rule in rules:
                if source_time is not None and rule["sourceTime"] is not None and source_time < rule["sourceTime"]:
                    continue
                target, previous = rule["price"], rule["lastObservedPrice"]
                crossed = (previous < target <= observed_price if rule["direction"] == "above"
                           else previous > target >= observed_price)
                db.execute("""UPDATE alerts SET lastObservedPrice=?, lastObservedAt=?,
                    sourceTime=COALESCE(?, sourceTime), status=?, triggeredAt=? WHERE id=?""",
                           (observed_price, stamp, source_time, "triggered" if crossed else "active",
                            stamp if crossed else None, rule["id"]))
                if crossed:
                    db.execute("""INSERT INTO alert_events (id,alertId,symbol,direction,price,
                        observedPrice,triggeredAt) VALUES (?,?,?,?,?,?,?)""",
                               (str(uuid4()), rule["id"], symbol, rule["direction"], target, observed_price, stamp))
            db.execute("""DELETE FROM alert_events WHERE sequence IN
                (SELECT sequence FROM alert_events ORDER BY sequence DESC LIMIT -1 OFFSET ?)""", (EVENT_LIMIT,))

    def _monitor(self):
        while not self._stop.is_set():
            started = time.monotonic()
            try:
                active = self._active()
                if active:
                    for symbol, (price, source_time) in self._samples(active).items():
                        if self._stop.is_set():
                            return
                        self._observe(symbol, active[symbol], price, source_time)
            except sqlite3.Error as exc:
                print(f"Alert monitor database error: {type(exc).__name__}", flush=True)
            self._stop.wait(max(1, self.poll_interval - (time.monotonic() - started)))
