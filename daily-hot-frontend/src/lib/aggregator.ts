/**
 * @description: daily-hot-api aggregator 代理层
 *
 * 方案 A：前端保留 daily-trending 的全部 UI 与路由（/api/{value}），
 * 但数据源统一改由 daily-hot-api 的 /hot-lists/{source} 提供。
 *
 * 职责：
 * 1. 源名映射：DT 的 value → aggregator 的 name（部分命名不一致）
 * 2. 请求 aggregator：带超时、手动刷新透传
 * 3. 字段映射：aggregator 的 HotListItem → DT 的 HotListItem
 * 4. 错误/空数据处理：与原有 errorResponse 语义对齐
 */

import type { HotListItem, IResponse } from '@/types'

/** aggregator 服务地址，可用环境变量覆盖 */
const AGGREGATOR_BASE = (process.env.AGGREGATOR_BASE_URL ?? 'http://127.0.0.1:6689').replace(/\/$/, '')

/** 请求超时（ms）：部分源（如 GitHub）冷启动抓取较慢，放宽到 30s */
const AGGREGATOR_TIMEOUT = 30_000

/**
 * DT value → aggregator source 名称映射。
 * 未列出的 value 默认同名直连。
 */
const SOURCE_ALIAS: Record<string, string> = {
  qq: 'qq-news',
  netease: 'netease-news',
  baidutieba: 'tieba',
  '10jqka': 'tonghuashun',
  wallstcn: 'wallstreet',
  'github-trending': 'github',
  'hello-github': 'hellogithub',
  'history-today': 'history',
  // 原神无独立源，米游社聚合米哈游系官方资讯作为近似替代
  genshin: 'miyoushe',
}

/** aggregator 返回的条目结构（仅列出用到的字段） */
interface AggregatorItem {
  id?: string | number
  title?: string
  desc?: string
  cover?: string
  author?: string
  hot?: number | string
  timestamp?: number
  url?: string
  mobileUrl?: string
  [key: string]: unknown
}

interface AggregatorResponse {
  code?: number
  data?: AggregatorItem[]
  message?: string
  [key: string]: unknown
}

/**
 * 将 aggregator 条目映射为 daily-trending 的 HotListItem。
 * 字段差异：cover→pic、author→tip、timestamp→tip 兜底。
 */
function mapItem(item: AggregatorItem): HotListItem {
  const url = item.url ?? ''

  return {
    id: item.id ?? url,
    title: item.title ?? '',
    desc: item.desc,
    pic: item.cover,
    // DT 用 tip 展示补充说明（如作者、时间），aggregator 无同名概念，用 author/时间兜底
    tip: item.author ?? (item.timestamp ? new Date(item.timestamp).toLocaleDateString('zh-CN') : undefined),
    hot: item.hot,
    url,
    mobileUrl: item.mobileUrl ?? url,
  }
}

/**
 * 代理请求 aggregator 的单个榜单。
 *
 * @param value      daily-trending 的榜单 value（即 /api/{value}）
 * @param refresh    是否手动刷新（透传 noCache=1 给 aggregator）
 * @returns          与 daily-trending IResponse 兼容的响应体
 */
export async function fetchAggregatorList(value: string, refresh = false): Promise<{ body: IResponse; ok: boolean }> {
  const source = SOURCE_ALIAS[value] ?? value
  const query = refresh ? '?noCache=1' : ''
  const url = `${AGGREGATOR_BASE}/hot-lists/${encodeURIComponent(source)}${query}`

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(AGGREGATOR_TIMEOUT),
      cache: 'no-store',
    })

    if (!res.ok) {
      return { body: { code: 500, msg: `aggregator HTTP ${res.status}`, timestamp: Date.now() }, ok: false }
    }

    const json = (await res.json()) as AggregatorResponse
    const list = Array.isArray(json.data) ? json.data.map(mapItem) : []

    return {
      body: {
        code: 200,
        msg: '请求成功',
        data: list,
        timestamp: Date.now(),
      },
      ok: list.length > 0,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    return { body: { code: 500, msg: `aggregator 请求失败: ${message}`, timestamp: Date.now() }, ok: false }
  }
}

export { SOURCE_ALIAS }
