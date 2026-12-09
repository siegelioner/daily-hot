#!/usr/bin/env node
/**
 *  dump 当前工程全部热榜源的元数据（name/title/type/link），并标注是否为本次移植的 29 个源。
 *  用法：node scripts/dump-sources.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'src/host-lists/sources');

// 本次从 newsnow / daily-trending 移植的 29 个源
const MIGRATED = new Set([
  'qq-music', 'netease-music', 'douban-book', 'woshipm', 'quark',
  'dongchedi', 'jjwxc', 'gp', 'arknights', 'yjwujian', 'zzz',
  'aihot', 'freebuf', 'mktnews', 'solidot', 'ghxi', 'ifeng',
  'sputniknewscn', 'cankaoxiaoxi', 'dongqiudi', 'fastbull', 'iqiyi',
  'nowcoder', 'zaobao', 'qqvideo', 'chongbuluo', 'pcbeta', 'xueqiu', 'kaopu',
]);

function parseDecorator(text) {
  const m = text.match(/@HotSource\(\{([\s\S]*?)\}\)/);
  if (!m) return null;
  const body = m[1];
  const pick = (key) => {
    const r = body.match(new RegExp(`${key}:\\s*['"]([^'"]+)['"]`));
    return r ? r[1] : '';
  };
  return { name: pick('name'), title: pick('title'), type: pick('type'), link: pick('link') };
}

const list = [];
// 注意：个别源文件（如 douyin.ts）不带 .source 后缀，因此匹配所有 .ts，
// 仅排除非源定义文件。
const EXCLUDE = new Set([
  'index.ts', 'index.spec.ts', 'source-adapter.ts', 'rss-adapter.ts',
  'source.types.ts', 'source.types.d.ts', 'base.source.ts',
]);
for (const file of fs.readdirSync(srcDir).filter(
  (f) => f.endsWith('.ts') && !EXCLUDE.has(f) && !f.endsWith('.d.ts'),
)) {
  const text = fs.readFileSync(path.join(srcDir, file), 'utf8');
  const meta = parseDecorator(text);
  if (!meta || !meta.name) continue;
  list.push({ ...meta, file, migrated: MIGRATED.has(meta.name) });
}

list.sort((a, b) => a.name.localeCompare(b.name));

// Markdown 表格
let md = '| # | 源标识 (name) | 名称 | 类型 | 来源 |\n';
md += '|---|---|---|---|---|\n';
list.forEach((s, i) => {
  const origin = s.migrated ? '移植' : '基座';
  md += `| ${i + 1} | \`${s.name}\` | ${s.title} | ${s.type || '-'} | ${origin} |\n`;
});
console.log(md);
console.log(`\n总计 ${list.length} 个源，其中基座 ${list.filter((s) => !s.migrated).length} 个，移植 ${list.filter((s) => s.migrated).length} 个。`);

// 同时输出 JSON 供文档/脚本使用
fs.writeFileSync(path.join(root, 'docs', 'sources-inventory.json'), JSON.stringify(list, null, 2) + '\n');
console.log('已写入 docs/sources-inventory.json');
