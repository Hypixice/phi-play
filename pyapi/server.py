"""
biligros 谱面市场 Python 代理服务（零第三方依赖，仅用 Python 3 标准库）

用途：
  - 转发 Phira 社区公开谱面接口（自带 60s 内存缓存与完整 CORS 头）；
  - 流式代理曲绘、预览音频与 .pez 谱面压缩包（避免部分 CDN 跨域限制）。

启动：
  python pyapi/server.py
默认监听 http://127.0.0.1:8787
"""

from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

UPSTREAM_API = os.environ.get("PHIRA_API_BASE", "https://api.phira.cn").rstrip("/")
PORT = int(os.environ.get("PORT", "8787"))
CACHE_TTL_SEC = 60.0
ALLOWED_PROXY_SUFFIXES = (
    "phira.cn",
    "5wyxi.com",
    "aliyuncs.com",
    "qiniucdn.com",
    "clouddn.com",
    "myqcloud.com",
    "r2.dev",
    "cloudflarestorage.com",
)

_list_cache: dict[str, tuple[float, bytes]] = {}


def _is_allowed_proxy_url(raw_url: str) -> bool:
    try:
        parsed = urllib.parse.urlparse(raw_url)
    except Exception:
        return False
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False
    host = parsed.hostname.lower()
    return any(host == s or host.endswith("." + s) for s in ALLOWED_PROXY_SUFFIXES)


class MarketProxyHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")

    def _send_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/health":
            self._send_json(200, {"status": "ok", "upstream": UPSTREAM_API})
            return

        if path == "/api/charts":
            self._handle_charts(qs)
            return

        if path.startswith("/api/charts/"):
            chart_id = path.split("/")[-1]
            self._handle_chart_detail(chart_id)
            return

        if path == "/api/proxy":
            raw_url = (qs.get("url") or [""])[0]
            self._handle_proxy(raw_url)
            return

        self._send_json(404, {"error": "not found"})

    def _handle_charts(self, qs: dict[str, list[str]]) -> None:
        params: dict[str, str] = {
            "page": (qs.get("page") or ["1"])[0],
            "pageNum": (qs.get("pageNum") or ["24"])[0],
            "order": (qs.get("order") or ["-updated"])[0],
        }
        search = (qs.get("search") or [""])[0].strip()
        division = (qs.get("division") or [""])[0].strip()
        if search:
            params["search"] = search
        if division:
            params["division"] = division

        query = urllib.parse.urlencode(params)
        now = time.monotonic()
        hit = _list_cache.get(query)
        if hit and now - hit[0] < CACHE_TTL_SEC:
            body = hit[1]
            self.send_response(200)
            self._send_cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        try:
            req = urllib.request.Request(
                f"{UPSTREAM_API}/chart?{query}",
                headers={"User-Agent": "biligros-market-proxy/1.0"},
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                body = resp.read()
        except Exception as exc:
            self._send_json(502, {"error": f"上游 Phira API 请求失败: {exc}"})
            return

        if len(_list_cache) > 200:
            _list_cache.clear()
        _list_cache[query] = (now, body)

        self.send_response(200)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _handle_chart_detail(self, chart_id: str) -> None:
        if not chart_id.isdigit():
            self._send_json(400, {"error": "invalid chart id"})
            return
        try:
            req = urllib.request.Request(
                f"{UPSTREAM_API}/chart/{chart_id}",
                headers={"User-Agent": "biligros-market-proxy/1.0"},
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                body = resp.read()
        except Exception as exc:
            self._send_json(502, {"error": f"上游 Phira API 请求失败: {exc}"})
            return

        self.send_response(200)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _handle_proxy(self, raw_url: str) -> None:
        if not _is_allowed_proxy_url(raw_url):
            self._send_json(400, {"error": "不允许代理该域名"})
            return
        try:
            req = urllib.request.Request(
                raw_url,
                headers={"User-Agent": "biligros-market-proxy/1.0"},
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = resp.read()
                ctype = resp.headers.get("Content-Type") or "application/octet-stream"
        except Exception as exc:
            self._send_json(502, {"error": f"拉取资源失败: {exc}"})
            return

        self.send_response(200)
        self._send_cors_headers()
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "public, max-age=3600")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), MarketProxyHandler)
    print(f"[biligros pyapi] listening on http://127.0.0.1:{PORT} (upstream: {UPSTREAM_API})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
