# Cloudflare Worker + D1 博客统计服务

> **已通过 Cloudflare MCP 部署上线**：
> - Worker 名称：`craig-blog-stats`
> - 线上端点：`https://craig-blog-stats.craig9re5.workers.dev`
> - D1 数据库：`craig-blog-stats-db`（`30dc4228-f587-42c0-9489-f95b42e9c083`）
> - `STATS_API_TOKEN` 与 `UV_DAILY_SALT` 已作为 Worker Secrets 安全配置（不入库）。

零 Cookie、不存原始 IP / User-Agent 的极简匿名统计后端，支持统计：
- 每日浏览量（PV）与去重独立访客（UV）
- 加密文章成功解锁次数（`unlock`）
- 来源域名分布（`daily_referrers`）
- 设备类型分布（`daily_devices`）

## 3 步部署上线

在 `worker/` 目录下执行（需先 `npx wrangler login` 登录你的 Cloudflare 账号）：

### 1. 创建 D1 数据库并建表

```powershell
cd worker
npx wrangler d1 create craig-blog-stats-db
```

把命令返回的 `database_id` 填入 [wrangler.jsonc](./wrangler.jsonc) 的 `d1_databases[0].database_id`，然后执行建表并同步类型：

```powershell
npx wrangler d1 execute craig-blog-stats-db --remote --file=./schema.sql
npx wrangler types
```

### 2. 配置读取密钥并部署

```powershell
npx wrangler secret put STATS_API_TOKEN
npx wrangler deploy
```

> 可选：再执行 `npx wrangler secret put UV_DAILY_SALT` 设置独立哈希盐值。

### 3. 启用博客上报与后台看板

1. 将部署得到的 Worker URL（例如 `https://craig-blog-stats.<your-subdomain>.workers.dev`）填入仓库根目录 [_config.yml](../_config.yml) 的 `analytics_endpoint` 并推送。
2. 打开管理后台 `composer/admin.html` → **站点设置**，填入同一个 Worker URL 和第 2 步设置的 `STATS_API_TOKEN`，点击「测试连通性」即可在总览页看到真实趋势图。
