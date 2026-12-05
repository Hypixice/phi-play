# biligros 谱面市场代理（pyapi）

用于为前端「谱面市场」转发 Phira 社区公开接口（`https://api.phira.cn`）并补充 CORS 响应头，支持曲绘、试听音频与 `.pez` 谱面包的流式下载。

## 快速启动

```bash
pip install -r pyapi/requirements.txt
python pyapi/server.py
```

默认监听 `http://127.0.0.1:8787`，启动后在 biligros 章节页点击 **「谱面市场」** 即可自动连接或填写代理地址。

## 环境变量

- `PORT`：监听端口，默认 `8787`
- `PHIRA_API_BASE`：上游 Phira API 地址，默认 `https://api.phira.cn`
