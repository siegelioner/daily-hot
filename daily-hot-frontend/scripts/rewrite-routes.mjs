#!/usr/bin/env node
/**
 * 将所有 src/app/api 下的 route.ts 统一改写为 aggregator 代理模板。
 * 每个路由只保留自己的 value，其余逻辑交给 lib/aggregator.ts。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiDir = path.resolve(__dirname, '../src/app/api');

const template = (value) => `/*
 * 数据源：daily-hot-api（方案 A 代理）
 * 本地路径 /api/${value} → aggregator /hot-lists/${value}
 */
import { fetchAggregatorList } from '@/lib/aggregator'
import { aggregatorResponse } from '@/lib/response'
import { isManualRefresh } from '@/lib/request'

export async function GET(request: Request) {
  const result = await fetchAggregatorList('${value}', isManualRefresh(request))
  return aggregatorResponse(result)
}
`;

let count = 0;
for (const dir of fs.readdirSync(apiDir)) {
  const routeFile = path.join(apiDir, dir, 'route.ts');
  if (!fs.existsSync(routeFile)) continue;
  fs.writeFileSync(routeFile, template(dir), 'utf8');
  count++;
}
console.log(`已改写 ${count} 个 API 路由为 aggregator 代理`);
