import { Injectable, Logger } from '@nestjs/common';
import { load } from 'cheerio';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListGetListResponse,
  HotListItem,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 newsnow: server/sources/zaobao.ts
// 原实现走第三方镜像 zaochenbao.com（GB2312），该镜像已失效（2026-11-24 实测 HTTP 000）。
// 改用联合早报官方站 /realtime/china（UTF-8），解析 a.article-link 与「N分钟前」相对时间。

const BASE = 'https://www.zaobao.com';
const URL = `${BASE}/realtime/china`;

/** 把「N分钟前 / N小时前 / N天前 / 刚刚 / HH:MM」解析为毫秒时间戳 */
function parseRelativeTime(text: string): number | undefined {
  const s = (text || '').trim();
  if (!s) return undefined;
  if (s.includes('刚刚')) return Date.now();
  const m = /(?:(\d+)\s*(分钟|小时|天|分|时))/.exec(s);
  if (m) {
    const n = parseInt(m[1], 10);
    const unit = m[2];
    const ms = unit.startsWith('分')
      ? n * 60 * 1000
      : unit.startsWith('时') || unit.startsWith('小时')
        ? n * 3600 * 1000
        : n * 86400 * 1000;
    return Date.now() - ms;
  }
  // 当天具体时刻，如「17:39」（早报页面对超过一定时间的新闻直接显示时刻）
  const hm = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (hm) {
    const d = new Date();
    d.setHours(parseInt(hm[1], 10), parseInt(hm[2], 10), 0, 0);
    // 若解析出的时刻在未来（跨时区/跨天），按昨天处理
    if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
    return d.getTime();
  }
  return undefined;
}

@Injectable()
@HotSource({
  name: 'zaobao',
  title: '联合早报',
  type: '热榜',
  link: 'https://www.zaobao.com',
  description: '联合早报中国即时新闻（官方站）',
})
export class ZaobaoSource implements HotListSource {
  private readonly logger = new Logger(ZaobaoSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: URL,
        noCache: noCache ?? options.noCache,
        ttl: 1800,
        responseType: 'text',
        retries: 3,
      });
      const $ = load(result.data);
      const data: HotListItem[] = [];
      $('a.article-link[href*="story"]').each((_, el) => {
        const a = $(el);
        const href = a.attr('href');
        const title = a.attr('title') || a.text().trim();
        // 相对时间在标题 a 的兄弟 div 里（如 <span>6分钟前</span>）
        const rel = a.parent().find('span').first().text();
        if (href && title) {
          data.push(
            toHotListItem({
              id: href,
              title,
              url: href.startsWith('http') ? href : BASE + href,
              pubDate: parseRelativeTime(rel),
            }),
          );
        }
      });
      // 去重（同一链接可能重复出现）
      const seen = new Set<string>();
      const unique = data.filter((item) => {
        if (seen.has(item.url)) return false;
        seen.add(item.url);
        return true;
      });
      return {
        data: unique,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `联合早报抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
