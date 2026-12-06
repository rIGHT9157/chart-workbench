#!/usr/bin/env python3
"""Serve the local chart workspace with an empty UDF datafeed."""

import hashlib
import json
import os
import sqlite3
import tempfile
import threading
import time
from collections import OrderedDict
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from uuid import UUID

from price_alerts import AlertError, PriceAlerts


ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("TV_DATA_DIR", ROOT / "data"))
STATIC_DIR = os.environ.get("TV_STATIC_DIR", ROOT / "static")
PINE_SCRIPTS_FILE = os.environ.get("TV_PINE_FILE", DATA_DIR / "pine_scripts.json")
CHART_LAYOUT_FILE = os.environ.get("TV_LAYOUT_FILE", DATA_DIR / "chart_layout.json")
CHART_SETTINGS_FILE = os.environ.get("TV_SETTINGS_FILE", DATA_DIR / "chart_settings.json")
ALERTS_DB = os.environ.get("TV_ALERTS_DB", DATA_DIR / "price_alerts.sqlite3")
HOST = os.environ.get("TV_HOST", "127.0.0.1")
PORT = int(os.environ.get("TV_PORT", "5000"))
MAX_JSON_BODY = 16 * 1024 * 1024

RESOLUTIONS = [
    "1S", "5S", "10S", "15S", "30S", "45S",
    "1", "2", "3", "5", "10", "15", "30", "45",
    "60", "120", "180", "240", "360", "480", "720",
    "1D", "1W", "1M", "3M", "6M", "12M",
]


def udf_response(route, query):
    if route == "config":
        return {"supports_search": True, "supports_group_request": False,
                "supports_marks": False, "supports_timescale_marks": False,
                "supports_time": True, "supported_resolutions": RESOLUTIONS,
                "exchanges": [], "symbols_types": []}
    if route == "search":
        return []
    if route == "symbols" and query.get("symbol") == ["NO_DATA"]:
        # The chart needs resolvable metadata to open an empty layout.
        return {"name": "NO_DATA", "ticker": "NO_DATA", "description": "尚未连接数据源",
                "type": "", "exchange": "—", "listed_exchange": "—", "exchange_listed_name": "—",
                "session": "24x7", "timezone": "Etc/UTC", "format": "price",
                "minmov": 1, "pricescale": 100, "visible_plots_set": "ohlc",
                "has_intraday": True, "has_seconds": True, "has_daily": True,
                "has_weekly_and_monthly": True, "supported_resolutions": RESOLUTIONS,
                "data_status": "endofday"}
    if route == "symbols":
        return {"s": "error", "errmsg": "No data source configured"}
    if route == "history":
        return {"s": "no_data"}
    if route == "quotes":
        return {"s": "ok", "d": []}
    if route == "time":
        now_ms = time.time_ns() // 1_000_000
        return now_ms if query.get("precision") == ["ms"] else now_ms // 1000
    return {"s": "error", "errmsg": "Unsupported UDF endpoint"}


_persistence_lock = threading.Lock()
_settings_writers = OrderedDict()
price_alerts = PriceAlerts(ALERTS_DB, udf_response)


def read_saved_json(path, default):
    try:
        with open(path, encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        return default


def content_revision(value):
    encoded = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def replace_saved_json(path, value):
    directory = os.path.dirname(os.path.abspath(path))
    os.makedirs(directory, exist_ok=True)
    name = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=directory, delete=False) as handle:
            name = handle.name
            json.dump(value, handle, ensure_ascii=False)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(name, path)
    finally:
        if name and os.path.exists(name):
            os.unlink(name)


def apply_layout_edits(layout, edits):
    if not isinstance(edits, list):
        raise ValueError("layout edits must be a list")
    for edit in edits:
        path = edit.get("path")
        if not isinstance(path, list):
            raise ValueError("layout edit needs a path")
        if not path:
            layout = edit["value"]
            continue
        node = layout
        for key in path[:-1]:
            if not ((isinstance(node, list) and type(key) is int and 0 <= key < len(node))
                    or (isinstance(node, dict) and isinstance(key, str))):
                raise ValueError("invalid layout edit path")
            node = node[key]
        key = path[-1]
        if isinstance(node, dict) and isinstance(key, str):
            if "value" in edit:
                node[key] = edit["value"]
            else:
                del node[key]
        elif isinstance(node, list) and type(key) is int and 0 <= key < len(node) and "value" in edit:
            node[key] = edit["value"]
        else:
            raise ValueError("invalid layout edit")
    return layout


def write_layout(body):
    current = read_saved_json(CHART_LAYOUT_FILE, None)
    revision = content_revision(current)
    if "edits" in body:
        write_id = body.get("writeId")
        if not isinstance(write_id, str) or not write_id:
            raise ValueError("layout patch needs a write ID")
        current_id = current.get("writeId") if isinstance(current, dict) else None
        if current_id == write_id:
            return {"s": "ok", "revision": revision}, 200
        after = body.get("after")
        if body.get("baseRevision") == revision:
            edits = body["edits"]
        elif current_id and isinstance(after, dict) and after.get("writeId") == current_id:
            # A normal save from this page reached the server just before its final beacon.
            edits = after["edits"]
        else:
            return {"s": "conflict", "revision": revision}, 409
        proposed = apply_layout_edits(current, edits)
        if not isinstance(proposed, dict) or proposed.get("writeId") != write_id:
            raise ValueError("invalid layout patch result")
    else:
        if "layout" not in body or (body["layout"] is not None and not isinstance(body["layout"], dict)):
            raise ValueError("layout must be an object or null")
        proposed = body["layout"]
        if proposed == current:
            return {"s": "ok", "revision": revision}, 200
        if body.get("baseRevision") != revision:
            return {"s": "conflict", "revision": revision}, 409
    replace_saved_json(CHART_LAYOUT_FILE, proposed)
    return {"s": "ok", "revision": content_revision(proposed)}, 200


def read_chart_settings():
    settings = read_saved_json(CHART_SETTINGS_FILE, {})
    if not isinstance(settings, dict) or not all(isinstance(v, str) for v in settings.values()):
        raise ValueError("Invalid stored chart settings")
    return settings


def write_chart_settings(body):
    changes = body.get("changes")
    if not isinstance(changes, dict):
        raise ValueError("changes must be an object")
    client, sequence = body.get("client"), body.get("sequence")
    prior_values = {}
    if "client" in body or "sequence" in body:
        if not isinstance(client, str) or type(sequence) is not int or sequence <= 0:
            raise ValueError("client UUID and positive integer sequence are required together")
        client = UUID(client).hex
        previous = _settings_writers.get(client)
        if previous is not None:
            _settings_writers.move_to_end(client)
            if sequence <= previous[0]:
                return {"s": "ok"}, 200
            prior_values = previous[1]
    current = read_chart_settings()
    updated = current.copy()
    conflicts = {}
    for key, change in changes.items():
        if not key or not isinstance(change, dict) or not {"value", "base"} <= change.keys():
            raise ValueError("Each setting requires a name, base and value")
        value, base = change["value"], change["base"]
        if any(v is not None and not isinstance(v, str) for v in (value, base)):
            raise ValueError("Setting values must be strings or null")
        if current.get(key) == value:
            continue  # The first attempt may have committed before the response was lost.
        # On close, the page can send a newer value before its previous write is acknowledged.
        own_previous = key in prior_values and prior_values[key] == current.get(key)
        if current.get(key) != base and not own_previous:
            conflicts[key] = current.get(key)
        elif value is None:
            updated.pop(key)
        else:
            updated[key] = value
    if conflicts:
        return {"s": "conflict", "conflicts": conflicts}, 409
    if updated != current:
        replace_saved_json(CHART_SETTINGS_FILE, updated)
    if client is not None:
        _settings_writers[client] = (sequence, {key: change["value"] for key, change in changes.items()})
        _settings_writers.move_to_end(client)
        if len(_settings_writers) > 256:
            _settings_writers.popitem(last=False)
    return {"s": "ok"}, 200


def write_script(body):
    data = read_saved_json(PINE_SCRIPTS_FILE, {"scripts": []})
    scripts = data.setdefault("scripts", [])
    if "scripts" in body:
        # Older pages submit the whole collection without a base revision.
        if body["scripts"] == scripts:
            return {"s": "ok", "count": len(scripts)}, 200
        return {"s": "conflict", "errmsg": "请刷新页面后保存脚本。"}, 409
    script_id = body.get("id")
    if not isinstance(script_id, str) or not script_id or "script" not in body or "baseRevision" not in body:
        raise ValueError("id, script and baseRevision are required")
    proposed = body["script"]
    if proposed is not None and (not isinstance(proposed, dict) or proposed.get("id") != script_id
                                 or not isinstance(proposed.get("code"), str)):
        raise ValueError("invalid script")
    matches = [i for i, item in enumerate(scripts) if isinstance(item, dict) and item.get("id") == script_id]
    current = scripts[matches[-1]] if matches else None
    revision = content_revision(current) if current is not None else None
    if proposed != current:
        if body["baseRevision"] != revision:
            return {"s": "conflict", "revision": revision}, 409
        if matches:
            for i in reversed(matches[1:]):
                scripts.pop(i)
            if proposed is None:
                scripts.pop(matches[0])
            else:
                scripts[matches[0]] = proposed
        else:
            scripts.append(proposed)
        replace_saved_json(PINE_SCRIPTS_FILE, data)
        revision = content_revision(proposed) if proposed is not None else None
    return {"s": "ok", "revision": revision}, 200


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=STATIC_DIR, **kwargs)

    def log_request(self, code="-", size="-"):
        if isinstance(code, int):
            status = code
        elif isinstance(code, str) and code.isdigit():
            status = int(code)
        else:
            status = 500
        if status >= 400:
            super().log_request(code, size)

    def list_directory(self, path):
        self.send_error(404, "Not found")
        return None

    def end_headers(self):
        if not urlsplit(self.path).path.startswith("/charting_library/bundles/"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, payload, status=200):
        if status < 400 and isinstance(payload, dict) and payload.get("s") == "error":
            self.log_error('"%s" %s %s', self.requestline, status, payload.get("errmsg", "error"))
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parts = urlsplit(self.path)
        if parts.path.startswith("/udf/"):
            return self.send_json(udf_response(parts.path[5:], parse_qs(parts.query)))
        if parts.path == "/api/alerts":
            try:
                return self.send_json(price_alerts.list())
            except (OSError, sqlite3.Error):
                return self.send_json({"s": "error", "errmsg": "暂时无法读取价格警报。"}, 503)
        try:
            if parts.path == "/api/chart/layout":
                layout = read_saved_json(CHART_LAYOUT_FILE, None)
                return self.send_json({"s": "ok", "layout": layout, "revision": content_revision(layout)})
            if parts.path == "/api/chart/settings":
                return self.send_json({"s": "ok", "settings": read_chart_settings()})
            if parts.path == "/api/pine/scripts":
                scripts = read_saved_json(PINE_SCRIPTS_FILE, {}).get("scripts", [])
                revisions = {item["id"]: content_revision(item) for item in scripts
                             if isinstance(item, dict) and isinstance(item.get("id"), str)}
                return self.send_json({"s": "ok", "scripts": scripts, "revisions": revisions})
        except (OSError, ValueError, AttributeError) as exc:
            return self.send_json({"s": "error", "errmsg": str(exc)}, 500)
        return super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path in ("/api/alerts", "/api/alerts/delete"):
            return self.write_alert(path)
        writers = {"/api/pine/scripts": write_script, "/api/chart/layout": write_layout,
                   "/api/chart/settings": write_chart_settings}
        writer = writers.get(path)
        if writer is None:
            return self.send_json({"s": "error", "errmsg": "Not found"}, 404)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 0:
                raise ValueError("Invalid Content-Length")
            if length > MAX_JSON_BODY:
                return self.send_json({"s": "error", "errmsg": "Payload too large"}, 413)
            body = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(body, dict):
                raise ValueError("Expected a JSON object")
            with _persistence_lock:
                result, status = writer(body)
        except (ValueError, TypeError, KeyError, IndexError, AttributeError) as exc:
            return self.send_json({"s": "error", "errmsg": str(exc)}, 400)
        except OSError as exc:
            return self.send_json({"s": "error", "errmsg": str(exc)}, 500)
        return self.send_json(result, status)

    def write_alert(self, path):
        if self.headers.get_content_type() != "application/json":
            return self.send_json({"s": "error", "errmsg": "请求格式应为 JSON。"}, 415)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 4096:
                raise AlertError("警报请求过大。", 413)
            if length <= 0:
                raise ValueError("empty request")
            body = json.loads(self.rfile.read(length).decode("utf-8"))
            result = price_alerts.create(body) if path == "/api/alerts" else price_alerts.delete(body)
        except AlertError as exc:
            return self.send_json({"s": "error", "errmsg": str(exc)}, exc.status)
        except (ValueError, RecursionError):
            return self.send_json({"s": "error", "errmsg": "警报请求格式无效。"}, 400)
        except (OSError, sqlite3.Error):
            return self.send_json({"s": "error", "errmsg": "暂时无法保存价格警报。"}, 503)
        return self.send_json(result)


if __name__ == "__main__":
    with ThreadingHTTPServer((HOST, PORT), Handler) as server:
        print(f"Serving {STATIC_DIR} on http://{HOST}:{PORT}", flush=True)
        try:
            price_alerts.start()
        except (OSError, sqlite3.Error) as exc:
            print(f"Price alert storage unavailable: {type(exc).__name__}", flush=True)
        try:
            server.serve_forever()
        finally:
            price_alerts.stop()

