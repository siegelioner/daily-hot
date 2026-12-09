# daily-hot-frontend（方案 A 前端）

> 当前工程目录：`F:/Project/daily-hot`（后端 `daily-hot-api`、前端 `daily-hot-frontend`、设计文档同级）。2026-11-25 由 workspace 迁移而来。

基于 `baiwumm/daily-trending` 的前端工程，数据源已改为从 `daily-hot-api` 获取。UI、交互、配置全部保留原项目，仅替换数据层。

## 架构

```
浏览器 → Next.js /api/{value} → aggregator /hot-lists/{source} → 各上游站点
```

- 前端只负责展示，不再直接抓取任何上游站点。
- 所有抓取逻辑、缓存、反爬 Cookie 由 aggregator 统一处理。
- 由于是服务端到服务端请求，不存在浏览器 CORS 问题。

## 改造点

1. `src/lib/aggregator.ts`：源名映射 + 请求转发 + 字段映射（cover→pic、author→tip）。
2. `src/lib/response.ts`：新增 `aggregatorResponse()`，复用原有消毒与缓存头逻辑。
3. `src/app/api/*/route.ts`：47 个路由统一改为调用代理层（由 `scripts/rewrite-routes.mjs` 生成）。
4. `.env.local`：`AGGREGATOR_BASE_URL` 指向 aggregator（默认 `http://127.0.0.1:6689`）。

## 源名映射（DT value → aggregator source）

| DT value | aggregator source |
|---|---|
| `qq` | `qq-news` |
| `netease` | `netease-news` |
| `baidutieba` | `tieba` |
| `10jqka` | `tonghuashun` |
| `wallstcn` | `wallstreet` |
| `github-trending` | `github` |
| `hello-github` | `hellogithub` |
| `history-today` | `history` |
| `genshin` | `miyoushe`（米游社近似替代） |

其余 value 与 aggregator source 同名。`steam` 已接入 aggregator 源（热销榜，国内网络走蒸汽中国镜像），正常返回数据。

## 启动

> 推荐：在项目根目录 `F:/Project/daily-hot` 执行 `./start.sh`（Windows 可双击 `start.bat`）。
> 脚本会自动清除代理环境变量、按需构建、依次启动后端与前端并等待健康检查通过。
> 双击启动时请保持黑色控制台窗口打开（可最小化）；关闭窗口会同时停止服务。
> 常用：`./start.sh status`、`./start.sh stop`、`./start.sh restart --dev`、`./start.sh check`。
> 日志在根目录 `logs/api.log`、`logs/web.log`。

以下是等效的手动启动方式（务必注意清除代理环境变量）：

先确保 aggregator 已启动（注意清除代理环境变量）：

```bash
cd daily-hot-api
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy -u ALL_PROXY -u all_proxy node dist/main.js
```

再启动前端：

```bash
cd daily-hot-frontend
pnpm dev
```

访问 `http://localhost:3000`。

## 验证

```bash
curl http://localhost:3000/api/weibo
curl http://localhost:3000/api/qq       # 别名映射 → qq-news
curl http://localhost:3000/api/zhihu
node scripts/verify-all-apis.mjs        # 全量 47 个路由自检
```

## 实施结果（2026-11-24）

- 全量自检 **47/47 通过**（2026-11-25 起 `steam` 已接入真实数据源，同样要求非空）。
- `tsc --noEmit` 通过，eslint 0 error。
- 抽样：`/api/weibo` 51 条、`/api/qq` 50 条、`/api/zhihu` 30 条。
- 代理超时设为 30s（GitHub 等源冷启动慢，首次可能超时，aggregator 缓存后正常）。
- 2026-11-25：`steam` 接入 aggregator 源（热销榜），不再返回空数据。

> **2026-12-09 更新**：前端展示平台由 47 扩充至 **81 个 / 8 个分类**（新增「生活服务」分类），API 路由同步为 81 个。移除了 12 个不可用的源（4 个境外无镜像：`nytimes`/`mktnews`/`fastbull`/`producthunt`；8 个空源：`v2ex`/`linuxdo`/`nodeseek`/`hostloc`/`pcbeta`/`xueqiu`/`coolapk`/`freebuf`），**后端 94 源全部保留**。当前全量自检 **81/81 通过**。完整清单见根目录 `数据源与平台名单.md`。

## 首页布局：分类导航切换（2026-11-25 改造）

原布局把 7 个分类（+「常看」）从上到下纵向全量铺开，右侧只有锚点指示器。现改为**顶部横向 Tab 导航**，点击分类只渲染该分类的卡片。

| 项 | 说明 |
|---|---|
| 导航组件 | `src/components/CategoryNav/index.tsx`，挂在 `Header` 第二行，随 Header sticky 吸顶 |
| 共享派生 | `src/hooks/use-home-view.ts`，导航与内容区共用 `sections` / `activeSection`，避免隐藏、收藏、排序后两处脱节 |
| 当前分类 | `useAppStore.activeCategory`（瞬态，不持久化）→ 每次打开默认「资讯综合」 |
| 数据加载 | 只渲染当前分类；`HotCard` 靠 `useInView` 懒加载，未渲染的卡片不发请求 |
| 搜索联动 | `HotSearch.activate()` 先切到目标平台所属分类，再发 `searchJump`，避免目标卡片未挂载 |
| hash 定位 | 支持 `#cat-分类名` 直达；切换 Tab 不写回 URL |
| 旧组件 | `src/components/CategoryIndicator/index.tsx` 已停用（保留供回滚），右侧锚点不再渲染 |

导航顺序自动跟随设置弹窗里的分类排序（`categoryOrder`）；每个 Tab 的数量角标是该分类当前可见平台数。键盘 ←→ 可切换分类。

**验证**：`tsc --noEmit` 通过、eslint 0 error、`next build` 生产构建成功、API 全量 47/47、无头 Chrome CDP 点击「游戏」Tab 确认只渲染 7 张该分类卡片。详见设计文档附录 E。

> 提示：`next dev` 下若用无头浏览器验证，HMR WebSocket 可能因本机代理报 `ERR_INVALID_HTTP_RESPONSE` 导致页面停在骨架态；用 `corepack pnpm build && corepack pnpm start` 生产模式验证即可。
