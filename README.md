# DailyHot

一个热榜聚合项目：**NestJS 后端**提供 94 个热榜数据源，**Next.js 前端**负责展示，前端通过 `/api/{value}` 代理后端 `/hot-lists/{source}`。

- 后端：`daily-hot-api`，端口 `6689`
- 前端：`daily-hot-frontend`，端口 `3000`
- 数据源聚合自三个上游项目：`daily-hot-api-main`（后端源）、`daily-trending-main`（前端 UI 与部分 API）、`newsnow-main`（NewsNow 源）

## 环境要求

| 依赖 | 版本 | 说明 |
|---|---|---|
| Node.js | ≥ 24 | 后端 `engines` 要求；`.nvmrc` 为 `24` |
| npm | ≥ 11 | 后端安装依赖 |
| pnpm | 11.24.0 | 前端安装依赖（可先 `corepack enable`） |
| Git Bash | 任意 | **Windows 必需**，`start.bat` 会自动调用它 |
| Redis / MongoDB | 可选 | 未安装时后端自动降级为内存缓存、不落库，热榜照常可用 |

## 快速开始

### 1. 拉取代码

```bash
git clone https://gitee.com/lionqiang/daily-hot.git
cd daily-hot
```

### 2. 安装依赖

```bash
# 后端
cd daily-hot-api
npm install

# 前端
cd ../daily-hot-frontend
corepack enable
pnpm install
```

### 3. 配置环境变量（可选）

后端不配置也能直接跑（所有配置都有默认值，Redis 空密码、无 MongoDB 时自动降级）。如需自定义：

```bash
cd daily-hot-api
cp .env.example .env
```

按需修改 `.env` 中的 `PORT`、`REDIS_PASSWORD`、`MONGODB_URI`、AI 相关 Key 等。常用默认值：`PORT=6689`、`CACHE_TTL=3600`、`REQUEST_TIMEOUT=6000`。

前端 `.env` 已在仓库中（站点名称、备案号等公开配置）。若后端地址不是本机默认地址，新建 `daily-hot-frontend/.env.local`：

```bash
AGGREGATOR_BASE_URL=http://127.0.0.1:6689
```

### 4. 启动

> 注意：`dist/` 和 `.next/` 不会随仓库提交，新设备首次启动需要构建。用 `--build` 一次性构建前后端。

**Windows**：双击 `start.bat`，或在项目根目录的 Git Bash 中执行：

```bash
./start.sh start --build
```

**Linux / macOS**：启动脚本依赖 Windows 的 `netstat` / `taskkill`，请分别手动启动两个服务（注意清除代理变量）：

```bash
# 终端 1：后端
cd daily-hot-api
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
npm install && npm run build && node dist/main.js

# 终端 2：前端
cd daily-hot-frontend
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy
corepack enable && pnpm install && pnpm build && pnpm start
```

### 5. 验证

```bash
curl http://127.0.0.1:6689/health          # 后端健康检查
curl http://127.0.0.1:3000/api/steam       # Steam 热销榜（50 条）
curl http://127.0.0.1:6689/hot-lists/all   # 所有可用数据源
```

浏览器打开 http://localhost:3000 即可看到首页。

## 启动脚本用法

在项目根目录执行（`start.bat` 支持同样的参数）：

| 命令 | 作用 |
|---|---|
| `./start.sh` | 启动全部（已有构建产物则直接运行） |
| `./start.sh start --build` | 重新构建前后端后启动（新设备首次推荐） |
| `./start.sh start --dev` | 前端以 `next dev` 开发模式启动 |
| `./start.sh start --api-only` / `--web-only` | 只启动后端 / 前端 |
| `./start.sh stop` | 停止全部（可加 `--api-only` / `--web-only`） |
| `./start.sh restart --build` | 重建并重启 |
| `./start.sh status` | 查看运行状态 |
| `./start.sh logs [api\|web]` | 跟随查看日志（Ctrl+C 退出） |
| `./start.sh check` | 环境自检，不启动服务 |

## 常见问题

**后端所有热榜都取不到数据**：多半是代理变量导致 axios 请求返回 400。必须通过 `start.sh` / `start.bat` 启动（脚本会清除 `HTTP(S)_PROXY` / `ALL_PROXY`），不要直接在带代理的终端里 `node dist/main.js`。

**GitHub、虎嗅等个别源为空**：上游站点超时或反爬，属正常波动，缓存后重试一般会恢复；不影响其他源。

**Steam 无数据**：Steam 官方接口在国内不可达，本项目使用 `store.steamchina.com`（蒸汽中国）的热销榜作为数据源，官方接口仅作兜底。

**Redis / MongoDB 未启动**：后端会自动降级（内存缓存、不落库），不影响热榜读取。需要历史数据和简报功能时再安装。

**部分源需要海外出口**：`mktnews`、`fastbull` 等源受上游地域封锁，国内网络可能无法获取。

## 项目结构

```
daily-hot/
├── daily-hot-api/          # NestJS 后端，94 个热榜源
│   ├── src/host-lists/sources/   # 各数据源实现（*.source.ts）
│   └── .env.example        # 环境变量模板
├── daily-hot-frontend/     # Next.js 前端
│   ├── src/app/api/        # /api/{value} 代理路由
│   ├── src/lib/aggregator.ts    # 后端代理与字段映射
│   └── .env                # 站点公开配置
├── start.sh / start.bat    # 一键启动脚本
└── DailyHotApi-二开设计方案.md
```

## 更新代码

```bash
git pull origin main
./start.sh restart --build   # 源码变更后需重建
```
