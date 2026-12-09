# DailyHotApi 多源聚合二开设计方案（HelTi NestJS 版）

> 目标：以 **HelTi/daily-hot-api**（`@ttkit/daily-hot-api` v0.1.5，NestJS 架构）为基座，移植 NewsNow 与 daily-trending 的独有数据源，构建统一热榜 API 服务。
> 核查日期：2026-11-24；工程迁移：2026-11-25。原始基座（调研时）：`F:\Project\daily-hot-api-main`（现已不在该位置）。
> 当前工程目录：`F:\Project\daily-hot`，含 `daily-hot-api`（后端二开）、`daily-hot-frontend`（前端）与本设计文档。
>
> **v2 变更说明**：基座由 imsy/Hono 版改为 HelTi/NestJS 版。原因：imsy 版停更 8 个月（最后提交 2026-03）且无测试；HelTi 版 12 天前仍在提交、有 33 个测试、已吸收 64 源（比 imsy 的 56 源更多），工程质量显著更高。

---

## 1. 可行性结论

**可行。** 这个 fork 具备完整的扩展体系，且已内置大量目标源：

| 依据 | 证据 |
|---|---|
| 扩展规范完整 | `docs/development/add-hot-source.md` 提供最小实现模板、注册步骤、缓存/错误处理和验证命令 |
| 统一数据契约 | `HotListItem` + `HotListGetListResponse`，所有源映射到同一结构 |
| HTTP 客户端健壮 | `HttpClientService` 内置超时、重试、防击穿（singleFlight）、稳定缓存键、volatile 参数过滤 |
| 测试护栏 | `index.spec.ts` 校验源数量与名称唯一性；skill CI 比对注册表与 `references/sources.md` |
| 依赖齐全 | `cheerio` 已用于 github 源，`axios` + NestJS HttpService 支持 `arraybuffer`，覆盖 HTML 解析需求 |
| 协议 | 三者均 MIT，代码复用无法律障碍，保留版权声明即可 |

**基座数据对比**（2026-11-24）：

| 项目 | Star | 最后提交 | 源数 | 测试 | 结论 |
|---|---|---|---|---|---|
| imsyy/DailyHotApi | 4110 | 2026-03-11 | 56 | 无 | 停更，长尾源失效无人修 |
| HelTi/daily-hot-api | 109 | 2026-11-12 | 64 | 33 个 | **选用**：活跃 + 工程规范 |

---

## 2. 源差集（关键，已精确核算）

三个本地项目按平台中文名标准化后：HelTi 基座已有 **64** 个源，设计方案计划移植 **32** 个独有源，其中 **3 个已被吸收**（格隆汇、东方财富、同花顺），**实际需新增 29 个**。

| 来源 | 需新增 | 清单（路由名） |
|---|---|---|
| **NS 批次 · 18** | HTML 型为主 | `aihot` `freebuf` `mktnews` `solidot` `ghxi` `ifeng` `sputniknewscn` `cankaoxiaoxi` `dongqiudi` `fastbull` `iqiyi` `nowcoder` `zaobao` `qqvideo` `chongbuluo` `pcbeta` `xueqiu` `kaopu` |
| **DT 批次 · 11** | JSON 型为主 | `qq-music` `woshipm` `gp` `quark` `dongchedi` `arknights` `jjwxc` `yjwujian` `zzz` `netease-music` `douban-book` |

已存在、直接跳过：`gelonghui`（格隆汇）、`eastmoney`（东方财富）、`tonghuashun`（同花顺）。

> 注：上一版方案写的"32 个需移植、26 个需新增"是错误估算（脚本字典漏项）。以本表 29 个为准。

---

## 3. 架构设计

```
消费层    前端热榜墙 / RSS / API / Agent Skill（基座已内置）
              ↕ GET /hot-lists/{name}?limit=&noCache=
核心层    HelTi 基座（不修改核心）
          · HotListsModule  · DiscoveryService(@HotSource 元数据)
          · HttpClientService(TTL/重试/防击穿)  · Redis 缓存  · 历史数据/AI简报
              ↕ getList(options, noCache) → HotListGetListResponse
适配层    新增 src/host-lists/sources/source-adapter.ts（字段映射、时间解析、兜底）
              ↕
数据源层  基座已有 64（保留） + 新增 29（DT 批次 11 + NS 批次 18）
```

**核心原则：不改基座核心、按官方扩展规范加文件。** 每个新源是一个 `@Injectable() @HotSource()` Provider，通过构造函数注入 `HttpClientService`。

---

## 4. 数据契约与字段映射

### 4.1 三方结构

基座 `HotListItem` 与方案原版 `ListItem` 几乎一致，必填 `id/title/url/mobileUrl`，可选 `desc/cover/author/hot/timestamp`。`HotListGetListResponse` 需含 `data[]`，`fromCache`/`updateTime` 由 `HttpClientService.get()` 返回值透传。

NewsNow `NewsItem`：`{id, title, url, mobileUrl?, pubDate?, extra?:{hover,date,info,diff,icon}}`
daily-trending `HotListItem`：`{id, title, desc?, url, mobileUrl?, tip?}`

### 4.2 映射表（照此实现）

| 基座字段 | NewsNow | daily-trending | 处理规则 |
|---|---|---|---|
| `id` | `id` | `id` | 直接映射 |
| `title` | `title` | `title` | 直接映射 |
| `url` | `url` | `url` | 直接映射 |
| `mobileUrl` | `mobileUrl?` | `mobileUrl?` | **缺失时用 `url` 兜底**（必填） |
| `desc` | `extra.info`（字符串时） | `desc?` | 无则 `undefined` |
| `timestamp` | `pubDate` | `tip` | `pubDate` 直接用；`tip` 能解析才填，否则 `undefined` |
| `hot` | `extra.diff` | — | ⚠️ `diff` 是名次涨跌（可为负），**不可当热度**，统一 `undefined` |
| `cover`/`author` | `extra.icon` | — | icon 可能是对象，首批跳过 |

### 4.3 适配层工具

新建 `src/host-lists/sources/source-adapter.ts`（放 sources 目录但**不加 @HotSource 装饰器**，不会被注册为源）：

```ts
import { HotListItem } from '../interfaces/hot-list.interface';

export interface RawItem {
  id: string | number;
  title: string;
  url: string;
  mobileUrl?: string;
  desc?: string;
  pubDate?: number | string;
  tip?: string;
}

export function toHotListItem(r: RawItem): HotListItem {
  const ts = r.pubDate != null
    ? (typeof r.pubDate === 'number' ? r.pubDate : Date.parse(r.pubDate))
    : r.tip ? Date.parse(r.tip) : NaN;
  return {
    id: r.id,
    title: r.title,
    url: r.url,
    mobileUrl: r.mobileUrl || r.url,
    desc: r.desc || undefined,
    hot: undefined,
    timestamp: Number.isFinite(ts) ? ts : undefined,
  };
}
```

---

## 5. 路由文件模板（NestJS 规范）

### 5.1 JSON 型（来自 daily-trending，以 QQ音乐为例）

```ts
// src/host-lists/sources/qq-music.source.ts
import { Injectable, Logger } from '@nestjs/common';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import { HotListGetListResponse } from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

@Injectable()
@HotSource({
  name: 'qq-music',
  title: 'QQ音乐',
  type: '热歌榜',
  link: 'https://y.qq.com/',
  description: 'QQ音乐巅峰榜·热歌',
})
export class QqMusicSource implements HotListSource {
  private readonly logger = new Logger(QqMusicSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(_options: GetListOptions, noCache?: boolean): Promise<HotListGetListResponse> {
    const url = 'https://c.y.qq.com/v8/fcg-bin/fcg_myqq_toplist.fcg';
    const result = await this.httpService.get<any>({ url, noCache, ttl: 3600 });
    const list = result.data?.data?.songlist ?? [];
    return {
      data: list.map((v: any) => toHotListItem({
        id: v.songid,
        title: v.data?.songname ?? v.songname,
        url: `https://y.qq.com/n/ryqq/songDetail/${v.songid}`,
      })),
      fromCache: result.fromCache,
      updateTime: result.updateTime,
    };
  }
}
```

### 5.2 HTML 型（来自 NewsNow，以联合早报为例）

```ts
// src/host-lists/sources/zaobao.source.ts
import { Injectable, Logger } from '@nestjs/common';
import * as cheerio from 'cheerio';
import { Buffer } from 'node:buffer';
import * as iconv from 'iconv-lite';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import { HotListGetListResponse } from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

const BASE = 'https://www.zaochenbao.com'; // 源项目用第三方镜像，上线前实测

@Injectable()
@HotSource({
  name: 'zaobao',
  title: '联合早报',
  type: '热榜',
  link: 'https://www.zaobao.com',
})
export class ZaobaoSource implements HotListSource {
  private readonly logger = new Logger(ZaobaoSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(_options: GetListOptions, noCache?: boolean): Promise<HotListGetListResponse> {
    const result = await this.httpService.get<ArrayBuffer>({
      url: `${BASE}/realtime/`,
      noCache,
      ttl: 1800,
      responseType: 'arraybuffer',
      retries: 3,
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0 Safari/537.36' },
    });
    const $ = cheerio.load(iconv.decode(Buffer.from(result.data), 'gb2312'));
    const items: HotListItem[] = [];
    $('div.list-block > a.item').each((_, el) => {
      const a = $(el);
      const href = a.attr('href');
      const title = a.find('.eps').text().trim();
      if (!href || !title) return;
      items.push(toHotListItem({ id: href, title, url: BASE + href }));
    });
    return { data: items, fromCache: result.fromCache, updateTime: result.updateTime };
  }
}
```

**注意**：NewsNow 的 `defineSource`/`myFetch`/`parseRelativeDate` 是 Nitro 全局注入，必须改写为 NestJS 类方法 + `httpService.get()` + 自行时间解析。

---

## 6. 注册与同步（每加一个源必做 4 件事）

按官方 `add-hot-source.md` 规范：

1. **创建源文件** `src/host-lists/sources/{name}.source.ts`，`@Injectable()` + `@HotSource({name,title,type,link})`。
2. **注册 Provider**：在 `src/host-lists/sources/index.ts` 导入类并加入 `HOT_LIST_SOURCES` 数组。
3. **更新测试数量**：`index.spec.ts` 中 `expect(HOT_LIST_SOURCES).toHaveLength(64)` 改为 `64 + 新增数`（全部完成后为 93）。
4. **同步 skill 文档**：`skills/daily-hot-api/references/sources.md` 增加新源行——skill CI 会比对注册表与该文档，不一致直接失败。
5. （推荐）按规范在 `docs/development/sources/` 创建维护说明，记录上游地址、映射、失败模式。

缓存注意：`HttpClientService` 的 `VOLATILE_REQUEST_KEYS` 会过滤 `_t/sign/timestamp` 等防缓存参数；若新源上游用了不在名单里的签名参数，需在 `http.service.ts` 补充，否则缓存永不命中。

---

## 7. 实施计划

| 阶段 | 工作 | 产出 | 估算 |
|---|---|---|---|
| P0 准备 | 建二开副本（已完成）、提取 29 源抓取逻辑、写 `source-adapter.ts` | 骨架 + 适配器 | 0.5 天 |
| P1 DT 批次 | 移植 11 个 JSON 型源 | 11 个 `.source.ts` | 1.5–2 天 |
| P2 NS 批次 | 移植 18 个 HTML 型源 | 18 个 `.source.ts` | 3–4 天 |
| P3 注册同步 | 改 index.ts / spec.ts / skills 文档 / docs | 注册完成 | 0.5 天 |
| P4 验证 | `npm install` + build + lint + jest + 启动 curl 验证 | 测试报告 | 0.5 天 |

---

## 8. 测试与验收

官方验证命令（每个源）：

```bash
npm run build
npx eslint "src/**/*.ts"
npx jest --runInBand src/host-lists/sources/index.spec.ts
curl http://localhost:6689/hot-lists/all
curl 'http://localhost:6689/hot-lists/{name}?limit=10'
curl 'http://localhost:6689/hot-lists/{name}?noCache=true'
```

单源验收：`data.length > 0`；每条 `id/title/url/mobileUrl` 非空；`noCache=true` 能刷新；注册表测试通过（数量 93、名称唯一）。

---

## 9. 风险控制

| 风险 | 应对 |
|---|---|
| 上游改版导致解析失效 | 单文件独立，删 Provider 即下线；健康检查脚本每日巡检 |
| Cookie 过期 | 环境变量化（基座已有 ConfigService），不写进源码/日志/文档 |
| 缓存键不命中 | 检查上游签名参数是否需加入 `VOLATILE_REQUEST_KEYS` |
| 第三方镜像不稳（zaobao 等） | 上线前实测，必要时换官方源 |
| skill CI 失败 | 注册表与 `sources.md` 同步更新 |
| 上游 fork 合并 | 改动集中在新增文件 + index.ts/spec.ts/docs，核心不动 |

---

## 附：核查依据

- 基座：`docs/development/add-hot-source.md`、`src/host-lists/sources/index.ts`、`index.spec.ts`、`src/http/http.service.ts`、`src/host-lists/interfaces/*`、`src/host-lists/sources/github.source.ts`、`AGENTS.md`
- 源项目：本地 `daily-trending-main/src/config/hot-list.tsx` 与 `src/app/api/*/route.ts`、`newsnow-main/server/sources/*` 与 `shared/sources.json`
- 仓库状态：GitHub API 实时查询，2026-11-24

---

## 附录 A：实施结果（2026-11-24 完成）

二开工程已落地：`F:/Project/daily-hot/daily-hot-api`（基座 HelTi 版的独立副本，原始项目未改动）。

### 完成情况

| 项目 | 结果 |
|---|---|
| 新增源文件 | 29 个 `.source.ts`（DT 批次 11 + NS 批次 18），全部位于 `src/host-lists/sources/` |
| 适配层 | `source-adapter.ts`（字段映射）、`rss-adapter.ts`（RSS 通用抓取） |
| 注册 | `index.ts` 追加 29 个 import + Provider，注册表从 64 → **93** |
| 测试同步 | `index.spec.ts` 期望值 64 → 93，注册表测试通过 |
| 文档同步 | `skills/.../sources.md` 按 5 个分类补入 29 行；`docs/development/sources/migrated-sources.md` 维护说明 |
| 辅助脚本 | `scripts/check-migrated-sources.mjs` 健康检查 |

### 验证结果

- `npm run build` ✅ 通过
- `npx eslint "src/host-lists/sources/*.ts"` ✅ 通过
- `npx jest --runInBand src/host-lists/sources/index.spec.ts` ✅ 通过（93 源唯一）
- 全量 jest：313/317 通过；4 个失败是基座 `cli/paths.spec.ts` 与 `run-state.spec.ts` 在 Windows 下的路径分隔符问题，**与本次移植无关**
- 服务启动成功：`/hot-lists/all` 返回 `count: 93`，29 个新源全部注册 ✅

### 环境限制说明（已定位根因，见附录 B）

服务进程内所有上游请求返回 403/410 的真因是**本机代理环境变量 `HTTP_PROXY/HTTPS_PROXY=http://127.0.0.1:61905` 污染了 axios**，并非 WAF 或沙箱出网限制。启动服务与跑健康检查前用 `env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy` 清除即可恢复正常（端到端 27/29）。

### 高风险源

`pcbeta`、`freebuf`、`zaobao`、`xueqiu` — 清除代理变量后端到端验证全部通过，不再是高风险；当前仅 `mktnews`/`fastbull` 因上游地域封锁取不到数据。

## 附录 B：健康检查、根因定位与修复（2026-11-24 最终版）

### 「0/29 / 阿里云 WAF 410」结论已推翻 —— 真凶是代理环境变量

早前 `check-migrated-sources.mjs` 返回 0/29，一度归因为「阿里云 WAF 拦截」。实测证伪：本机环境变量注入了

```
HTTP_PROXY=http://127.0.0.1:61905
HTTPS_PROXY=http://127.0.0.1:61905
```

axios（@nestjs/axios 底层）默认读取这两个变量，把 HTTPS 请求发给本地代理；代理对 HTTPS 目标返回 **400 "The plain HTTP request was sent to HTTPS port"**（早期表现为 410/WAF 页）。curl / Node 原生 fetch 行为不同，于是出现「curl 通、axios 不通」的假象。

证据链：
1. 三方对照（`test-stack-compare.mjs`）：带代理时 axios 400；`env -u` 清除后 axios 对 weibo/thepaper 全部 200。
2. 清除代理重启服务后，基座自带 weibo/ithome/thepaper/baidu 全部恢复 5 条 —— 与移植代码无关。
3. 老 UA 对照：懂车帝对 iPhone/Android UA 返回 3.7KB 移动反爬页（叠加因素）。

**正确的启动/验证命令**：

```bash
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy node dist/main.js
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy node scripts/check-migrated-sources.mjs
```

### 端到端结果：27/29 通过

四个原高风险源（zaobao / pcbeta / freebuf / xueqiu）全部通过。本轮修复 3 个源：

| 源 | 诊断 | 修复 |
|---|---|---|
| `zaobao` | 第三方镜像 `zaochenbao.com` 已死 | 改用官方站 `zaobao.com/realtime/china`，解析 `a.article-link[href*=story]` + 相对时间 ✅ |
| `pcbeta` | RSS 直连返回 JS 反爬挑战页 | 注入 `HttpService`，POST `/__access_review`（action=environment）握手拿 Cookie 后取 RSS ✅ |
| `qqvideo` | POST body 简化版返回 0 条 | 补全 `flip_info.flip_params` 的 `mvl_strategy_info/un_policy_id/sub_module_id` 等字段 → 30 条 ✅ |
| `ghxi` | 站点换 WordPress AeroCorePro 主题 | 选择器 `.sec-panel...li` → `.article-list .article-item` + 绝对日期解析 ✅ |
| `dongchedi` | 随机 UA 命中移动端反爬页 | 固定桌面 Chrome UA + `responseType:'text'` ✅ |
| `freebuf` / `xueqiu` | 本身正常 | 无需改动 ✅ |

### 仍失败的 2 个源（上游地域封锁，非代码缺陷）

| 源 | 现象 |
|---|---|
| `mktnews` | `api.mktnews.net` 返回 403 拦截页，主站超时；换 UA/Origin/Referer/端点均无效 |
| `fastbull` | 返回「FastBull 国际版中国大陆地区访问提示」页，需海外出口或代理 |

验证：`npm run build`、全量 `eslint`、注册表测试（93 源唯一）全部通过。改动文件：`qqvideo.source.ts`、`ghxi.source.ts`、`dongchedi.source.ts`（本轮），`pcbeta.source.ts`、`zaobao.source.ts`（早前）；维护文档 `migrated-sources.md` 已同步。

## 附录 C：当前数据源完整清单（93 个，2026-11-24）

清单由 `scripts/dump-sources.mjs` 从源码 `@HotSource` 装饰器自动提取，与 `/hot-lists/all` 注册表完全一致（93 个，无遗漏无重复）；结构化版本见 `docs/sources-inventory.json`。

### C.1 基座自带源（64 个）

`36kr`, `51cto`, `52pojie`, `acfun`, `baidu`, `bilibili`, `caixin`, `cls`, `coolapk`, `csdn`, `dgtle`, `douban-group`, `douban-movie`, `douyin`, `eastmoney`, `eastmoney-stock`, `geekpark`, `gelonghui`, `github`, `guokr`, `hackernews`, `hellogithub`, `history`, `honkai`, `hostloc`, `hupu`, `huxiu`, `ifanr`, `ithome`, `ithome-xijiayi`, `jd`, `jianshu`, `jin10`, `juejin`, `kuaishou`, `linuxdo`, `lol`, `miyoushe`, `netease-news`, `ngabbs`, `nodeseek`, `nytimes`, `producthunt`, `qq-news`, `sina`, `sina-news`, `smzdm`, `sspai`, `starrail`, `taobao`, `thepaper`, `tieba`, `tonghuashun`, `toutiao`, `v2ex`, `wallstreet`, `weatheralarm`, `weibo`, `weread`, `xinyu`, `yicai`, `yystv`, `zhihu`, `zhihu-daily`

### C.2 本次移植源（29 个）

`aihot`, `arknights`, `cankaoxiaoxi`, `chongbuluo`, `dongchedi`, `dongqiudi`, `douban-book`, `fastbull`, `freebuf`, `ghxi`, `gp`, `ifeng`, `iqiyi`, `jjwxc`, `kaopu`, `mktnews`, `netease-music`, `nowcoder`, `pcbeta`, `qq-music`, `qqvideo`, `quark`, `solidot`, `sputniknewscn`, `woshipm`, `xueqiu`, `yjwujian`, `zaobao`, `zzz`

### C.3 逐源明细（name / 名称 / 类型 / 来源）

> 完整 93 行表格见 `daily-hot-api/docs/sources-inventory.json`；此处从略以避免文档冗余。重新生成：`node scripts/dump-sources.mjs`。

### C.4 健康状态

- 27/29 移植源端到端有数据；`mktnews`、`fastbull` 因上游地域封锁取不到（非代码缺陷）。
- 基座 64 源中，weibo/ithome/thepaper/baidu 等抽测全部正常。

## 附录 D：方案 A 前端集成（2026-11-24）

### D.1 决策

后端 API 已完备，但基座自带 `views/home.hbs` 只是静态介绍页，不渲染榜单。采用**方案 A**：复用 `baiwumm/daily-trending` 前端，数据源改为从 aggregator 获取。

工程副本：`F:/Project/daily-hot/daily-hot-frontend`（复制自 `baiwumm/daily-trending`，未改动其原始项目；2026-11-25 随工程迁移至此）。

### D.2 架构

```
浏览器 → Next.js /api/{value} → aggregator /hot-lists/{source} → 各上游站点
```

前端只做展示，抓取/缓存/反爬全部由 aggregator 负责；服务端到服务端请求，无 CORS 问题。

### D.3 改造点

| 文件 | 说明 |
|---|---|
| `src/lib/aggregator.ts`（新增） | 源名映射 + 请求转发 + 字段映射（cover→pic、author/timestamp→tip）+ 超时/错误处理 |
| `src/lib/response.ts`（改） | 新增 `aggregatorResponse()`，复用数据消毒与缓存头 |
| `src/app/api/*/route.ts`（47 个） | 统一改为代理模板，由 `scripts/rewrite-routes.mjs` 生成 |
| `.env.local`（新增） | `AGGREGATOR_BASE_URL=http://127.0.0.1:6689` |

### D.4 源名映射（DT value → aggregator source）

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

其余 38 个 value 同名直连。`steam` 最初在 aggregator 无对应源；2026-11-25 已补上 steam 热销榜源（国内走蒸汽中国镜像），正常返回数据。

### D.5 启动与验证

```bash
# 1) 启动 aggregator（必须清除代理变量）
cd daily-hot-api
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy node dist/main.js

# 2) 启动前端（建议用国内镜像装依赖，next 大包走官方源极慢）
cd daily-hot-frontend
corepack pnpm install --registry https://registry.npmmirror.com
corepack pnpm dev
```

验证：`curl http://localhost:3000/api/weibo`、`/api/qq`（验证别名映射）、`/api/zhihu`。
全量自检：`node scripts/verify-all-apis.mjs`。

### D.6 实施结果（2026-11-24 完成）

- 前端工程 `daily-hot-frontend` 已就绪，UI/交互/配置全部保留原 daily-trending。
- 47 个 `/api/{value}` 路由全部改为 aggregator 代理，`scripts/rewrite-routes.mjs` 可重新生成。
- 全量自检 **47/47 通过**（2026-11-25 起 `steam` 已接入真实数据源，同样要求非空）。
- `tsc --noEmit` 通过、eslint 0 error。
- 关键修复：代理超时 15s→30s（GitHub 冷启动慢）、无源 value 返回空数据而非 404。
- 抽样实测：`/api/weibo` 51 条、`/api/qq`→qq-news 50 条、`/api/zhihu` 30 条、标题/链接字段映射正确。
- 注意：`github-trending` 首次冷抓取可能超 30s，aggregator 缓存后即正常。

---

## 附录 E：首页布局改造 —— 分类导航切换（2026-11-25 完成）

### E.1 需求与确认

原首页（daily-trending 基座）把「常看」+ 7 个分类**从上到下纵向全量铺开**，右侧 `CategoryIndicator` 只是锚点滚动 + scroll-spy 高亮，并非分类切换。需求是改为**顶部横向 Tab 导航**：点某个分类**只渲染该分类的卡片**，其余分类切换后才出现。

开工前确认的三个参数：

| 参数 | 选择 |
|---|---|
| 导航形态 | 顶部横向 Tab（选中高亮 + 数量角标，可横向滚动，键盘 ←→ 可切换） |
| 默认分类 | 「资讯综合」（每次打开都落第一个分类，不记忆上次选择） |
| 数据加载 | 只请求当前分类（`HotCard` 基于 `useInView` 懒加载，未渲染即不请求） |

**不需要安装任何前端 Skill**：这是对现有 Next.js 16 / React 19 / HeroUI 3 / Tailwind 4 工程的组件级改造，现有文件编辑 + `tsc` + `eslint` + `next build` + 无头浏览器 CDP 已覆盖全部验证。技能列表中的 `mini-program-development`（微信小程序）、`cloud-service`（后端/数据库）、`发布为应用`（部署）均不适用。

### E.2 改动清单

| 文件 | 改动 |
|---|---|
| `src/hooks/use-home-view.ts`（新增） | 抽出共享派生：`sections`、`activeCategory`（含失效回退）、`activeSection`、`categoryOfValue`。顶部导航与内容区共用同一份结果，避免隐藏/收藏/排序后两处不一致 |
| `src/store/useAppStore.ts` | 新增瞬态状态 `activeCategory` / `setActiveCategory`，**不持久化**（`partialize` 不含，persist 浅合并以 `''` 补全，无需升 version） |
| `src/components/CategoryNav/index.tsx`（新增） | 顶部 Tab 导航；选中胶囊高亮、数量角标、`role="tablist"` + 方向键；SSR 首帧用配置推导的静态 Tab 规避 hydration 不匹配；接管 `#cat-分类` hash 定位（只处理一次，不写回 hash） |
| `src/components/Header/index.tsx` | 外层 `div`→`header`，改 `flex-col`：第一行保持原 logo/时间/按钮 grid，第二行挂 `CategoryNav`，整体随 Header sticky 吸顶 |
| `src/app/page.tsx` | 从 `sections.map` 全量分节改为只渲染 `activeSection`；骨架屏同步为单分类网格；移除 `CategoryIndicator`、`id="cat-*"`、`scroll-mt-24`、锚点/hash 滚动逻辑；保留卡片网格、BlurFade/motion 动画、用户排序/隐藏/收藏 |
| `src/components/HotSearch/index.tsx` | `activate()` 先按 `categoryOfValue` 切到目标分类再发 `searchJump`，否则目标卡片未挂载、跳转落空 |
| `src/components/CategoryIndicator/index.tsx` | 标注 DEPRECATED（保留文件供回滚，不再引用） |

**未改动**：47 个 `/api/*` 路由、`src/lib/aggregator.ts`、后端 `daily-hot-api`（93 源）、`HOT_CATEGORY_LIST` 配置与设置弹窗的分类排序逻辑（导航顺序自动跟随 `categoryOrder`）。

### E.3 关键设计点

- **共享派生是核心**：导航与内容都从 `useHomeView()` 取数据，否则「设置里隐藏平台 / 收藏移入常看 / 调整分类顺序」后 Tab 列表和内容会脱节。
- **默认落「资讯综合」而非「常看」**：`activeCategory` 初始 `''`，回退优先级为「显式选择 → `HOT_CATEGORY_LIST[0]` → 第一个可见分节」，避免有收藏时默认落在虚拟分类。
- **单分类天然满足"只请求当前分类"**：`HotCard` 用 `useInView({ once: true })` 触发 `run()`，未渲染的卡片不发请求；切换时新卡片挂载并加载，切回时走后端缓存。
- **hash 语义收敛**：只读一次 `#cat-分类` 用于分享链接定位，切换 Tab 不再 `replaceState` 写回，保证"每次打开默认第一个分类"。
- **吸顶**：导航放进已 sticky 的 Header 内，无需额外计算偏移量。

### E.4 验证结果（2026-11-25）

| 项 | 结果 |
|---|---|
| `tsc --noEmit` | 通过，0 错误 |
| `eslint`（改动文件） | 0 error（仅原有 `no-console` 警告） |
| `next build` | 生产构建成功，47 个 API 路由 + 静态资源全部生成 |
| 前端 API 全量自检 | **47/47 通过**（2026-11-25 起 `steam` 返回 50 条热销榜数据） |
| 无头 Chrome CDP 交互验证 | **PASS**：初始选中「资讯综合」渲染 9 张卡；点击「游戏」后选中态/标题切为「游戏」、只渲染 7 张卡且不含资讯综合平台 |
| 真实渲染截图 | 顶部 Tab 横向排列、单一分类标题、卡片网格与数据正常 |

验证过程中的两个环境性干扰（均非代码缺陷）：

1. `kuaishou` 首次自检空数据 —— 后端缓存了上游偶发空结果，用手动刷新参数触发缓存回写后恢复 50 条，重跑 47/47。
2. `next dev` 下无头 Chrome 的 HMR WebSocket 报 `ERR_INVALID_HTTP_RESPONSE`，React 未 hydration、页面停在骨架态 —— 改用 `next build && next start` 生产模式验证即正常。

### E.5 当前状态

改造后两个服务已启动用于验证（后端 6689 / 前端 3000，前端为生产模式 `next start`）。启动命令见 D.5；后端**必须清除代理环境变量**，否则 axios 会被本地代理 `127.0.0.1:61905` 拦截。
- 详细见 `daily-hot-frontend/README-aggregator.md`。

**2026-12-09 补充（前端平台扩充）**：上述 47/47 为当时的实施记录。此后前端展示平台由 47 扩充至 **81 个 / 8 分类**（新增「生活服务」），API 路由同步为 81 个，全量自检 **81/81 通过**。共移除 12 个不可用源——4 个境外无镜像（`nytimes`/`mktnews`/`fastbull`/`producthunt`）与 8 个空源（`v2ex`/`linuxdo`/`nodeseek`/`hostloc`/`pcbeta`/`xueqiu`/`coolapk`/`freebuf`）；后端 94 源全部保留，接口可直连。完整清单见根目录 `数据源与平台名单.md`。
