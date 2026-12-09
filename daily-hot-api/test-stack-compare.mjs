/**
 * 三方请求栈对照：curl / Node 原生 fetch / axios
 * 目的：定位 WAF 410 到底拦在哪一层，验证「改用 fetch 栈」是否可行
 */
import axios from 'axios';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36';

const TARGETS = [
  {
    name: 'weibo',
    url: 'https://weibo.com/ajax/side/hotSearch',
    headers: { Referer: 'https://weibo.com/', Accept: 'application/json' },
  },
  {
    name: 'zhihu',
    url: 'https://www.zhihu.com/api/v3/feed/topstory/hot-lists/total?limit=50&desktop=true',
    headers: { Referer: 'https://www.zhihu.com/hot', Accept: 'application/json' },
  },
  {
    name: 'ithome',
    url: 'https://www.ithome.com/',
    headers: { Referer: 'https://www.ithome.com/', Accept: 'text/html' },
  },
  {
    name: 'thepaper',
    url: 'https://cache.thepaper.cn/contentapi/wwwIndex/rightSidebar',
    headers: { Referer: 'https://www.thepaper.cn/', Accept: 'application/json' },
  },
];

function summarize(text) {
  if (!text) return '(empty)';
  return text.replace(/\s+/g, ' ').slice(0, 90);
}

async function testCurl(t) {
  try {
    const { execFileSync } = await import('node:child_process');
    const args = ['-sS', '-m', '20', '-o', 'NUL', '-w', '%{http_code}'];
    args.push('-A', UA);
    for (const [k, v] of Object.entries(t.headers)) args.push('-H', `${k}: ${v}`);
    args.push(t.url);
    const code = execFileSync('curl', args, { encoding: 'utf8' });
    return `HTTP ${code.trim()}`;
  } catch (e) {
    return `ERROR ${String(e.message).slice(0, 80)}`;
  }
}

async function testFetch(t) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const res = await fetch(t.url, {
      headers: { 'User-Agent': UA, ...t.headers },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await res.text();
    return `HTTP ${res.status} | len ${text.length} | ${summarize(text)}`;
  } catch (e) {
    return `ERROR ${String(e.message).slice(0, 80)}`;
  }
}

async function testAxios(t) {
  try {
    const res = await axios.get(t.url, {
      headers: { 'User-Agent': UA, ...t.headers },
      timeout: 20000,
      validateStatus: () => true,
    });
    const text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
    return `HTTP ${res.status} | len ${text.length} | ${summarize(text)}`;
  } catch (e) {
    const code = e.response?.status ?? 'NO_RESPONSE';
    return `HTTP ${code} ERROR ${String(e.message).slice(0, 60)}`;
  }
}

console.log('UA =', UA, '\n');
for (const t of TARGETS) {
  console.log(`========== ${t.name} ==========`);
  console.log('URL:', t.url);
  console.log('[curl ] ', await testCurl(t));
  console.log('[fetch] ', await testFetch(t));
  console.log('[axios] ', await testAxios(t));
  console.log('');
}
