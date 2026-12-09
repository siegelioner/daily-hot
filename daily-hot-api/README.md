# daily-hot-api

一个基于 NestJS 的每日热榜聚合 API 服务，内置 **94 个**中文与全球热榜源，支持 Redis 缓存、MongoDB 历史数据存储与查询、定时抓取、AI 深度简报，并提供可全局安装的 CLI 与 Agent Skill。

> **来源说明**：本项目基于 [HelTi/daily-hot-api](https://github.com/HelTi/daily-hot-api)（MIT 协议）二开。在原项目基础上扩展到 94 个热榜源、修复 Steam 数据源（改走蒸汽中国镜像）、补齐 Agent Skill 的源清单，并做了本地化适配。原始版权声明见 [LICENSE](./LICENSE)。

📖 [快速开始](./docs/guide/getting-started.md) · [API 参考](./docs/reference/api.md) · [开发指南](./docs/development/architecture.md) · [上游在线文档](https://helti.github.io/daily-hot-api/)（通用用法可参考，本项目新增源以仓库内文档为准）

## 功能特性

- 🔥 聚合 94 个平台的实时热榜（知乎、微博、B 站、百度、抖音、头条、GitHub、Hacker News、财联社、同花顺、Steam 等）
- 🚀 基于 Redis 的高效缓存机制（无 Redis 时自动降级为内存缓存）
- 📊 历史热点数据存储和查询功能（需 MongoDB）
- ⏰ 定时自动抓取热点数据，历史数据定时备份
- 🔍 支持全文搜索和高级查询
- 🎯 基于 URL 的数据去重机制
- 🤖 AI 分析数据生成深度简报
- 📰 通用新闻简报：按财经、综合新闻、科技、体育板块生成统一结构的新闻条目
- 🖥️ 支持 npm 全局安装的 CLI，一条命令启动/停止热点服务
- 🧠 提供 Agent Skill，Claude Code、Codex、Cursor 等 agent 可直接查询热榜/历史/简报
- 🖼️ 配套前端 `daily-hot-frontend` 展示 81 个平台 / 8 个分类（位于主仓库 `daily-hot` 中，不在本包内）

## 支持的站点

<details>
<summary>展开查看全部 94 个数据源</summary>

### 综合 / 热榜 / 社区（27）

| 站点 | 数据源 ID | 榜单类型 |
|------|-----------|----------|
| 知乎 | `zhihu` | 热榜 |
| 知乎日报 | `zhihu-daily` | 推荐榜 |
| 微博 | `weibo` | 热搜榜 |
| 百度 | `baidu` | 热榜 |
| 抖音 | `douyin` | 热榜 |
| 今日头条 | `toutiao` | 热榜 |
| 腾讯新闻 | `qq-news` | 热点榜 |
| 网易新闻 | `netease-news` | 热点榜 |
| 新浪网 | `sina` | 热榜 |
| 新浪新闻 | `sina-news` | 榜单 |
| 澎湃新闻 | `thepaper` | 热榜 |
| 百度贴吧 | `tieba` | 热议榜 |
| 虎扑 | `hupu` | 步行街热帖 |
| NGA | `ngabbs` | 论坛热帖 |
| V2EX | `v2ex` | 主题榜 |
| 全球主机交流论坛 | `hostloc` | 最新动态 |
| NodeSeek | `nodeseek` | 最新 |
| Linux.do | `linuxdo` | 热门文章 |
| 吾爱破解 | `52pojie` | 热榜 |
| 酷安 | `coolapk` | 热榜 |
| AcFun | `acfun` | 排行榜 |
| 快手 | `kuaishou` | 热榜 |
| 英雄联盟 | `lol` | 更新公告 |
| 哔哩哔哩 | `bilibili` | 热榜 |
| 人人都是产品经理 | `woshipm` | 热榜 |
| 牛客 | `nowcoder` | 热搜 |
| 虫部落 | `chongbuluo` | 热门 |

### 科技 / 开发者 / 产品（26）

| 站点 | 数据源 ID | 榜单类型 |
|------|-----------|----------|
| 36氪 | `36kr` | 热榜 |
| 51CTO | `51cto` | 热榜 |
| CSDN | `csdn` | 排行榜 |
| 掘金 | `juejin` | 热榜 |
| GitHub | `github` | 趋势 |
| HelloGitHub | `hellogithub` | 热门仓库 |
| Hacker News | `hackernews` | Popular |
| Product Hunt | `producthunt` | Today |
| 少数派 | `sspai` | 热榜 |
| 爱范儿 | `ifanr` | 快讯 |
| IT之家 | `ithome` | 热榜 |
| IT之家「喜加一」 | `ithome-xijiayi` | 最新动态 |
| 极客公园 | `geekpark` | 热门文章 |
| 虎嗅 | `huxiu` | 24 小时 |
| 数字尾巴 | `dgtle` | 热门文章 |
| 简书 | `jianshu` | 热门推荐 |
| 果壳 | `guokr` | 热门文章 |
| 芯语 | `xinyu` | 最新 |
| Freebuf | `freebuf` | 网络安全 |
| Solidot | `solidot` | 科技 |
| 观海看点 | `ghxi` | 最新 |
| 爱奇艺 | `iqiyi` | 热播榜 |
| 腾讯视频 | `qqvideo` | 热搜榜 |
| 靠谱新闻 | `kaopu` | 资讯 |
| 远景论坛 | `pcbeta` | Win11 |
| AIHOT | `aihot` | AI 资讯 |

### 财经 / 商业（12）

| 站点 | 数据源 ID | 榜单类型 |
|------|-----------|----------|
| 财新网 | `caixin` | 排行榜 |
| 财联社 | `cls` | 头条 |
| 东方财富 | `eastmoney` | 热点 |
| 东方财富热股排行 | `eastmoney-stock` | 财经 |
| 格隆汇 | `gelonghui` | 财经 |
| 金十数据 | `jin10` | 推荐榜 |
| 同花顺财经 | `tonghuashun` | 财经 |
| 华尔街见闻 | `wallstreet` | 热门文章 |
| 第一财经 | `yicai` | 头条 |
| MKTNews | `mktnews` | 快讯 |
| 法布财经 | `fastbull` | 快讯 |
| 雪球 | `xueqiu` | 热门股票 |

### 娱乐 / 游戏 / 生活 / 消费（21）

| 站点 | 数据源 ID | 榜单类型 |
|------|-----------|----------|
| Steam | `steam` | 热销榜（蒸汽中国） |
| 豆瓣讨论 | `douban-group` | 讨论精选 |
| 豆瓣电影 | `douban-movie` | 新片榜 |
| 豆瓣读书 | `douban-book` | 热门图书 |
| 崩坏3 | `honkai` | 最新动态 |
| 崩坏：星穹铁道 | `starrail` | 最新动态 |
| 米游社 | `miyoushe` | 最新动态 |
| 游研社 | `yystv` | 全部文章 |
| 微信读书 | `weread` | 排行榜 |
| 京东 | `jd` | 热销总榜 |
| 淘宝 | `taobao` | 首页好货 |
| 什么值得买 | `smzdm` | 热门榜 |
| 历史上的今天 | `history` | 历史 |
| 中央气象台 | `weatheralarm` | 气象预警 |
| QQ音乐 | `qq-music` | 热歌榜 |
| 网易云音乐 | `netease-music` | 热歌榜 |
| 晋江文学城 | `jjwxc` | 总分榜 |
| 和平精英 | `gp` | 官方资讯 |
| 明日方舟 | `arknights` | 官方公告 |
| 永劫无间 | `yjwujian` | 官方资讯 |
| 绝区零 | `zzz` | 官方公告 |

### 国际（8）

| 站点 | 数据源 ID | 榜单类型 |
|------|-----------|----------|
| 纽约时报 | `nytimes` | 新闻 |
| 参考消息 | `cankaoxiaoxi` | 热榜 |
| 卫星通讯社 | `sputniknewscn` | 最新 |
| 懂球帝 | `dongqiudi` | 头条 |
| 凤凰网 | `ifeng` | 热点资讯 |
| 联合早报 | `zaobao` | 热榜 |
| 夸克 | `quark` | 今日热点 |
| 懂车帝 | `dongchedi` | 今日要闻 |

</details>

完整清单与来源专属参数见 [`skills/daily-hot-api/references/sources.md`](./skills/daily-hot-api/references/sources.md)，实际可用源以 `GET /hot-lists/all` 的实时结果为准。

## 技术栈

- **框架**: NestJS
- **缓存**: Redis（可选）
- **数据库**: MongoDB（可选）
- **语言**: TypeScript

## 本地运行

安装 Node.js >= 24，推荐安装 Redis 和 MongoDB：Redis 用于查询缓存（没有则使用内存缓存），MongoDB 用于保存历史数据（可选）。

```bash
# 克隆项目
git clone https://github.com/siegelioner/daily-hot.git
cd daily-hot

# 安装依赖
npm install

# 环境配置
cp .env.example .env
```

### 运行项目

```bash
# 开发模式
npm run dev

# 监听模式
npm run start:dev

# 生产模式
npm run start:prod
```

> 本机若启用了 HTTP 代理（如 Clash），启动前需清除 `HTTP_PROXY` / `HTTPS_PROXY` 等变量，否则后端请求会被代理拦截，表现为所有热榜源都取不到数据。主仓库的 `start.sh` 已内置这一处理。

## 命令行工具（CLI）

已发布到 npm：包名 **`@qiangdx/daily-hot-api`**，安装后终端命令仍为 **`daily-hot-api`**。全局安装后可以在任意目录启动/停止服务：

```bash
npm install -g @qiangdx/daily-hot-api

daily-hot-api                    # 前台启动，读取当前目录的 .env
daily-hot-api -p 6699            # 指定端口前台启动
daily-hot-api start -d           # 后台启动
daily-hot-api status             # 查看状态
daily-hot-api logs -f            # 跟踪后台日志
daily-hot-api stop               # 停止服务
```

从源码调试时，也可以构建后直接使用等价入口：

```bash
npm run build
node bin/daily-hot-api.js --help
node bin/daily-hot-api.js start -d --config .env
```

不想全局安装时可以直接用 npx：`npx @qiangdx/daily-hot-api --help`。

CLI 会把运行状态和后台日志写入 `~/.daily-hot-api`（可用 `DAILY_HOT_API_HOME` 或 `--home` 修改），端口默认取 `.env` 的 `PORT`，否则 6689。完整命令、退出码和故障排查见 [`docs/guide/cli.md`](./docs/guide/cli.md)。

## Agent Skill（给 AI Agent 用）

仓库内置了符合 [Agent Skills](https://agentskills.io/specification) 规范的 skill：`skills/daily-hot-api`。安装后，Claude Code、Codex、Cursor、Copilot、OpenCode、OpenClaw 等 agent 可以直接获取 94 个平台热榜、历史热点和只读的 AI 每日简报。

```bash
# 安装到用户级（所有项目可用）
npx skills add siegelioner/daily-hot --skill daily-hot-api -g

# 或只装到 Claude Code
npx skills add siegelioner/daily-hot --skill daily-hot-api -g -a claude-code -y
```

然后直接用自然语言提问，例如：

- “今天微博、知乎、B 站都有什么热点？各取前 10 条。”
- “汇总今天科技圈热榜，带来源链接。”
- “读一下今天的 AI 每日简报。”

skill 会自动连接或启动一个本地隔离实例（零配置、无需 API Key）；历史热点与 AI 简报需要连接已配置 MongoDB / AI Key 的自建实例（`DAILY_HOT_API_BASE_URL`）。状态目录默认为 `~/.daily-hot-api-skill`，`stop` 只停止 skill 自己启动的实例。

环境要求：Node.js >= 22.20（推荐 24）、可访问 npm 与热榜来源站点。详见 [`docs/guide/agent-skill.md`](./docs/guide/agent-skill.md) 和 [`docs/development/agent-skill.md`](./docs/development/agent-skill.md)。

## API 接口

### 获取热榜列表

```
GET /hot-lists/{sourceName}?type=1&noCache=false
```

- `sourceName`：数据源 ID，见上方站点表或 `GET /hot-lists/all`
- `noCache`：是否跳过缓存（可选）
- `type`：具体的热点类型（可选，部分来源支持）

示例：`/hot-lists/zhihu`、`/hot-lists/juejin?type=1`

### 查看所有接口

```
GET /hot-lists/all
```

## 历史数据功能

### 历史数据查询

```
GET /api/history/search?source=zhihu&keyword=AI&page=1&limit=10
```

### 定时任务管理

```
GET /api/scheduler/status
POST /api/scheduler/trigger
```

详细说明请参考：[历史热点](./docs/guide/history.md)、[定时任务](./docs/guide/scheduler.md)

## 开发指南

### 添加新的热榜数据源

数据源使用 DiscoveryModule 实现动态注册服务功能。

1. 在 `src/host-lists/sources/` 目录下创建新的数据源文件
2. 实现 `HotListSource` 接口
3. 使用 `@HotSource` 装饰器注册数据源

示例：

```typescript
@Injectable()
@HotSource({
  name: 'sourceName',
  title: '示例热榜',
  type: '热榜',
  link: 'https://example.com',
})
export class ExampleSource implements HotListSource {
  async getList(options: GetListOptions = {}, noCache?: boolean): Promise<HotListGetListResponse[]> {
    // 实现获取数据的逻辑
  }
}
```

然后在 `hot-lists.module.ts` 中引入该源。

## 部署

### 本地部署

推荐使用 pm2 部署：

```sh
sh deploy-pm2.sh
```

### Docker 部署

```bash
# 构建镜像
docker build -t daily-hot-api .

# 运行容器（镜像内置 NODE_ENV=production，必须传入 MONGODB_URI）
docker run -p 6689:6689 \
  -e MONGODB_URI=mongodb://<mongo-host>:27017/daily-hot-api \
  daily-hot-api
```

把 `<mongo-host>` 换成实际地址；Docker Desktop 上访问宿主机的 MongoDB 可用 `host.docker.internal`。

或者使用 make 命令：

```bash
make deploy
```

> 本项目不维护公共 Docker 镜像，请按上面的命令自行构建。上游项目另有 `ttkit/daily-hot-api` / `ghcr.io/helti/daily-hot-api` 镜像，但不包含本项目新增的源，不建议直接使用。

启用完整服务：

```bash
# 1. 创建网络
docker network create hot-api-net

# 2. 启动 Redis
docker run -d --name redis --network hot-api-net redis:7-alpine

# 3. 启动 MongoDB
docker run -d --name mongodb --network hot-api-net mongo:7.0

# 4. 启动应用，传入环境变量指向上面的服务
docker run -d --name daily-hot-api \
  --network hot-api-net \
  -p 6689:6689 \
  -e REDIS_HOST=redis \
  -e REDIS_PORT=6379 \
  -e MONGODB_URI=mongodb://mongodb:27017/daily-hot-api \
  daily-hot-api
```

### 环境变量

| 变量名 | 描述 | 默认值 |
|--------|------|--------|
| `PORT` | 服务端口 | `6689` |
| `REDIS_HOST` | Redis 主机 | `localhost` |
| `REDIS_PORT` | Redis 端口 | `6379` |
| `REDIS_PASSWORD` | Redis 密码 | `` |
| `CACHE_TTL` | 缓存过期时间（秒） | `3600` |
| `MONGODB_URI` | MongoDB 连接字符串，`NODE_ENV=production` 时必填，缺失会启动失败 | `` |
| `SCHEDULER_AUTO_START` | 是否自动启动定时抓取任务 | `false` |
| `SCHEDULER_CRON_EXPRESSION` | 定时抓取任务 Cron 表达式 | `0 */12 * * *` |

更多配置查看 `.env.example`。

### TODO：失效接口改造

以下数据源受上游反爬或地域限制影响，可能间歇性失败。后端仍保留这些源，配套前端已默认不展示。修复后可将对应的 `[ ]` 勾选为 `[x]`。

| 状态 | 站点名称 | 数据源 ID | 说明 |
|:----:|----------|-----------|------|
| [ ] | NodeSeek | `nodeseek` | 偶发超时 |
| [ ] | 纽约时报 | `nytimes` | 需海外出口 |
| [ ] | Linux.do | `linuxdo` | 偶发超时 |
| [ ] | Product Hunt | `producthunt` | 直连超时 |
| [ ] | 法布财经 | `fastbull` | 地域限制 |
| [ ] | MKTNews | `mktnews` | 地域限制 |

## 📢 免责声明

- 本项目提供的 `API` 仅供开发者进行技术研究和开发测试使用。使用该 `API` 获取的信息仅供参考，不代表本项目对信息的准确性、可靠性、合法性、完整性作出任何承诺或保证。本项目不对任何因使用该 `API` 获取信息而导致的任何直接或间接损失负责。
- 本项目并未与相关信息提供方建立任何关联或合作关系，获取的信息均来自公开渠道，如因使用该 `API` 获取信息而产生的任何法律责任，由使用者自行承担。
- 本项目对使用 `API` 获取的信息进行了最大限度的筛选和整理，但不保证信息的准确性和完整性。使用 `API` 获取信息时，请务必自行核实信息的真实性和可靠性。
- 本项目保留对 `API` 的随时更改、停用、限制使用等措施的权利。

## 😘 鸣谢

- 直接上游：[HelTi/daily-hot-api](https://github.com/HelTi/daily-hot-api)（MIT）—— 本项目在其基础上二开，扩展了热榜源并做本地化适配
- 部分数据源来自 [imsyy/DailyHotApi](https://github.com/imsyy/DailyHotApi)
- 配套前端参考 [baiwumm/daily-trending](https://github.com/baiwumm/daily-trending)（主仓库 `daily-hot-frontend`）

## 许可证

MIT。本项目基于 HelTi/daily-hot-api（Copyright (c) 2025 longqian）二开，原始版权与许可声明保留在 [LICENSE](./LICENSE) 中。
