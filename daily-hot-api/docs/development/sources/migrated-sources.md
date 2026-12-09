# 移植源维护说明（29 个）

本文件汇总从 `baiwumm/daily-trending` 与 `ourongxing/newsnow` 移植的 29 个源。所有源文件位于 `src/host-lists/sources/`，统一通过 `source-adapter.ts` 映射到 `HotListItem`，RSS 源共用 `rss-adapter.ts`。

## 通用约定

- 字段映射：`toHotListItem()` 保证 `id/title/url/mobileUrl` 必填，`mobileUrl` 缺失时用 `url` 兜底。
- **不映射名次涨跌为热度**：newsnow 的 `extra.diff` 是排名变化，禁止写入 `hot`。
- 缓存：`ttl` 单位为秒；`HttpClientService` 自动过滤 `_t/sign/timestamp` 等易变参数。
- 单源抓取失败时返回 `{data: []}` 并记录日志，不影响其他源。
- Cookie 需求：xueqiu 通过注入 `HttpService` 读取 Set-Cookie；其余源无需 Cookie。

## daily-trending 批次（11 个）

| 源 | 上游 | 类型 | 备注 |
|---|---|---|---|
| `qq-music` | `c.y.qq.com/v8/fcg-bin/fcg_v8_toplist_cp.fcg?topid=26` | JSON | 需 Referer: y.qq.com |
| `netease-music` | `music.163.com/api/playlist/detail?id=3778678` | JSON | 需 Referer: music.163.com |
| `douban-book` | `m.douban.com/rexxar/api/v2/subject_collection/book_{fiction,nonfiction}/items` | JSON | 两榜合并去重 |
| `woshipm` | `woshipm.com/api2/app/article/popular/daily` | JSON | hot 取 scores |
| `quark` | `iflow.quark.cn/iflow/api/v1/article/aggregation` | JSON | publish_time 为毫秒 |
| `dongchedi` | `dongchedi.com` 内嵌 `__NEXT_DATA__` | HTML | 解析 script JSON；须固定桌面 Chrome UA（随机 UA 中的 iPhone/Android UA 会返回移动反爬页，无 `__NEXT_DATA__`），并设 `responseType: 'text'` |
| `jjwxc` | `jjwxc.net/topten.php?orderstr=7` | HTML | gb18030 编码 |
| `gp` | `gp.qq.com/main.shtml` | HTML | gbk 编码，按新闻 ID 去重 |
| `arknights` | `ak.hypergryph.com/api/news?page=1,2` | JSON | 两页合并按 cid 去重 |
| `yjwujian` | `yjwujian.cn/news/` | HTML | 锚文本含 [MM-DD] 日期 |
| `zzz` | `bbs-api-static.miyoushe.com/painter/wapi/getNewsList?gids=8` | JSON | 绝区零公告 |

## newsnow 批次（18 个）

| 源 | 上游 | 类型 | 备注 |
|---|---|---|---|
| `cankaoxiaoxi` | `china.cankaoxiaoxi.com/json/channel/{zhongguo,guandian,gj}/list.json` | JSON | 三频道合并 |
| `dongqiudi` | `api.dongqiudi.com/app/tabs/web/1.json` | JSON | 按 created_at 排序 |
| `ifeng` | `ifeng.com` 内嵌 `allData` 变量 | HTML | 正则提取 JSON |
| `sputniknewscn` | `sputniknews.cn/services/widget/lenta/` | HTML | data-unixtime 需补 3 位 |
| `zaobao` | `zaobao.com/realtime/china`（官方站） | HTML | 2026-11-24 修正：原第三方镜像 `zaochenbao.com` 已失效（HTTP 000），改用官方站；解析 `a.article-link[href*=story]` + 相对时间（N分钟前/HH:MM） |
| `pcbeta` | `bbs.pcbeta.com/forum.php?mod=rss&fid=563` | RSS+反爬 | 2026-11-24 修正：需先 POST `/__access_review`（action=environment）拿 Cookie，再带 Cookie 取 RSS；已注入 `HttpService` 实现握手 |
| `chongbuluo` | `chongbuluo.com/forum.php?mod=guide&view=hot` | HTML | 论坛热帖 |
| `mktnews` | `api.mktnews.net/api/flash?type=0` | JSON | 需 Origin/Referer；⚠️ 本环境上游返回 403（主站超时），疑为地域/网络封锁，见"已知风险" |
| `fastbull` | `fastbull.com/cn/express-news` | HTML | data-date 毫秒；⚠️ 本环境上游返回"中国大陆地区访问提示"页，地域封锁，见"已知风险" |
| `nowcoder` | `gw-c.nowcoder.com/api/sparta/hot-search/top-hot-pc` | JSON | 按 type 区分 URL |
| `xueqiu` | `stock.xueqiu.com/v5/stock/hot_stock/list.json` | JSON | 需先访问首页取 Cookie |
| `iqiyi` | `mesh.if.iqiyi.com/portal/lw/v7/channel/card/videoTab` | JSON | device 参数必需 |
| `qqvideo` | `pbaccess.video.qq.com/.../getCard` | POST | 电视剧热搜榜；2026-11-24 修正：POST body 必须带全 `flip_info.flip_params` 的 `mvl_strategy_info/un_policy_id/sub_module_id` 等字段，简化版返回 0 条、完整版返回 30 条 |
| `ghxi` | `ghxi.com/category/all` | HTML | 2026-11-24 修正：站点改用 WordPress AeroCorePro 主题，选择器由 `.sec-panel .sec-panel-body .post-loop li` 改为 `.article-list .article-item`，日期为绝对日期 |
| `aihot` | `aihot.news/feed/all.xml` | RSS | — |
| `solidot` | `solidot.org/index.rss` | RSS | — |
| `kaopu` | `kaopunews.com/feed.xml` | RSS | — |
| `freebuf` | `freebuf.com/feed` | RSS | WAF 可能拦截 |
| `pcbeta` | `bbs.pcbeta.com/forum.php?mod=rss&fid=563` | RSS+反爬 | 见上方 2026-11-24 修正（environment 握手） |

## 已知风险

- **代理环境变量**：本机 `HTTP_PROXY/HTTPS_PROXY` 会污染 axios 导致全部源 0 条；启动服务与跑健康检查脚本前必须 `env -u` 清除（见下文）。
- `mktnews` / `fastbull`：上游对本机网络地域封锁，需换网络环境。
- `dongchedi`：随机 UA 中的移动端 UA 会拿到反爬页，已固定桌面 UA；若上游改版需跟进。
- `xueqiu` 的 Cookie 握手依赖雪球首页可访问；若失败则返回空列表。
- `pcbeta`：反爬策略可能升级（当前 environment 验证可放行；若出现滑块挑战需补 slide 分支）。
- `zaobao` / `ghxi`：官方页 HTML 结构随改版可能变化，选择器需跟进。

## 健康检查与网络限制说明（2026-11-24 更新）

### 关键结论：此前「0/29 / WAF 410」的真凶是**代理环境变量**

早前判断为「阿里云 WAF 拦截」，实测证伪。真正的根因是本机环境变量中注入了：

```
HTTP_PROXY=http://127.0.0.1:61905
HTTPS_PROXY=http://127.0.0.1:61905
```

`axios`（@nestjs/axios 底层）默认读取 `HTTP_PROXY/HTTPS_PROXY` 并把 HTTPS 请求发给这个本地代理，代理对 HTTPS 目标返回 **400 "The plain HTTP request was sent to HTTPS port"**（早期表现被记为 410/WAF 页）。而 `curl`、Node 原生 `fetch` 的行为不同，导致「curl 通、axios 不通」的假象。

**证据链**：

1. 三方请求栈对照（`test-stack-compare.mjs`）：带代理时 axios 400；`env -u HTTP_PROXY -u HTTPS_PROXY` 后 axios 对 weibo/thepaper 全部 200。
2. 清除代理变量后重启服务，基座自带源（weibo/ithome/thepaper/baidu）全部恢复 5 条 —— 证明与移植代码无关。
3. 老 UA 对照：懂车帝对 iPhone/Android UA 返回 3.7KB 反爬页，与代理问题叠加。

**正确启动方式**（本环境必须清除代理变量）：

```bash
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy node dist/main.js
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy node scripts/check-migrated-sources.mjs
```

### 端到端健康检查结果（清除代理 + 修复后）

**27/29 个源有数据**，四个原高风险源全部通过：

| 源 | 结果 |
|---|---|
| `zaobao` | ✅ 官方站解析正常 |
| `pcbeta` | ✅ environment 握手后 RSS 正常 |
| `freebuf` | ✅ RSS 正常 |
| `xueqiu` | ✅ Cookie 握手 + JSON 正常 |

本轮修复：

| 源 | 问题 | 修复 |
|---|---|---|
| `qqvideo` | POST body 简化版返回 0 条 | 补全 `flip_info.flip_params` 的 `mvl_strategy_info/un_policy_id/sub_module_id` 等字段 → 30 条 |
| `ghxi` | 站点换 WordPress 主题，选择器失效 | `.sec-panel...li` → `.article-list .article-item` + 绝对日期解析 → 5 条 |
| `dongchedi` | 随机 UA 命中移动反爬页 | 固定桌面 Chrome UA + `responseType:'text'` → 5 条 |

### 仍失败的 2 个源（上游地域/网络封锁，非代码缺陷）

| 源 | 现象 | 结论 |
|---|---|---|
| `mktnews` | `api.mktnews.net` 返回 403 HTML 拦截页，主站 `mktnews.net` 超时；换 UA/Origin/Referer/端点均无效 | 上游对本机网络封锁，代码无误，换网络环境可恢复 |
| `fastbull` | 返回「FastBull 国际版中国大陆地区访问提示」页 | 地域封锁，本地无法绕过；需海外出口或代理 |

## 验证

```bash
npm run build
npx eslint "src/host-lists/sources/*.ts"
npx jest --runInBand src/host-lists/sources/index.spec.ts
node scripts/check-migrated-sources.mjs http://localhost:6689
```
