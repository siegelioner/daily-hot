#!/usr/bin/env node
/** 全量验证 47 个 /api/{value} 路由是否能从 aggregator 取到数据 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiDir = path.resolve(__dirname, '../src/app/api');
const dirs = fs.readdirSync(apiDir)
  .filter((d) => fs.existsSync(path.join(apiDir, d, 'route.ts')))
  .sort();

let ok = 0;
const fail = [];
for (const d of dirs) {
  try {
    const res = await fetch(`http://localhost:3000/api/${d}`, {
      signal: AbortSignal.timeout(30000),
    });
    const j = await res.json();
    const n = Array.isArray(j.data) ? j.data.length : 0;
    if (n > 0) ok++;
    else fail.push(`${d}:空(code=${j.code},msg=${j.msg || ''})`);
    process.stdout.write(n > 0 ? '.' : 'X');
  } catch (e) {
    fail.push(`${d}:${e.message.slice(0, 30)}`);
    process.stdout.write('X');
  }
}
console.log(`\n\n通过 ${ok}/${dirs.length}`);
console.log('失败:', fail.join(', ') || '无');
