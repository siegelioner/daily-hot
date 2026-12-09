/*
 * 数据源：daily-hot-api（方案 A 代理）
 * 本地路径 /api/toutiao → aggregator /hot-lists/toutiao
 */
import { fetchAggregatorList } from '@/lib/aggregator'
import { aggregatorResponse } from '@/lib/response'
import { isManualRefresh } from '@/lib/request'

export async function GET(request: Request) {
  const result = await fetchAggregatorList('toutiao', isManualRefresh(request))

  return aggregatorResponse(result)
}
