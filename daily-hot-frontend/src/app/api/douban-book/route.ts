/*
 * 数据源：daily-hot-api（方案 A 代理）
 * 本地路径 /api/douban-book → aggregator /hot-lists/douban-book
 */
import { fetchAggregatorList } from '@/lib/aggregator'
import { aggregatorResponse } from '@/lib/response'
import { isManualRefresh } from '@/lib/request'

export async function GET(request: Request) {
  const result = await fetchAggregatorList('douban-book', isManualRefresh(request))

  return aggregatorResponse(result)
}
