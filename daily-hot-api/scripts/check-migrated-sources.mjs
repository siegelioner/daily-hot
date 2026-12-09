#!/usr/bin/env node
/**
 * 新增移植源的健康检查脚本。
 * 遍历 /hot-lists/all，逐个请求本次移植的 29 个源，统计空数据与错误。
 *
 * 用法：
 *   node scripts/check-migrated-sources.mjs [baseUrl]
 * 默认 baseUrl = http://localhost:6689
 */
const base = process.argv[2] || 'http://localhost:6689';

const MIGRATED = [
  'qq-music', 'netease-music', 'douban-book', 'woshipm', 'quark',
  'dongchedi', 'jjwxc', 'gp', 'arknights', 'yjwujian', 'zzz',
  'aihot', 'freebuf', 'mktnews', 'solidot', 'ghxi', 'ifeng',
  'sputniknewscn', 'cankaoxiaoxi', 'dongqiudi', 'fastbull', 'iqiyi',
  'nowcoder', 'zaobao', 'qqvideo', 'chongbuluo', 'pcbeta', 'xueqiu', 'kaopu',
];

async function check(source) {
  try {
    const res = await fetch(`${base}/hot-lists/${source}?limit=5`, {
      signal: AbortSignal.timeout(20000),
    });
    const json = await res.json();
    const count = Array.isArray(json.data) ? json.data.length : 0;
    return { source, ok: count > 0, count, message: json.message };
  } catch (e) {
    return { source, ok: false, count: 0, message: e.message };
  }
}

const results = [];
for (const s of MIGRATED) {
  const r = await check(s);
  results.push(r);
  console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${s.padEnd(16)} ${r.count} 条 ${r.message || ''}`);
}

const ok = results.filter((r) => r.ok).length;
console.log(`\n汇总: ${ok}/${results.length} 个源有数据`);
if (ok < results.length) {
  console.log('无数据的源:', results.filter((r) => !r.ok).map((r) => r.source).join(', '));
  process.exitCode = 1;
}
