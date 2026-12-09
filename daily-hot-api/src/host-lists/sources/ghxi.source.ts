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

// 移植自 newsnow: server/sources/ghxi.ts

const UNITS: Record<string, number> = {
  秒: 1000,
  分钟: 60 * 1000,
  小时: 60 * 60 * 1000,
  天: 24 * 60 * 60 * 1000,
  周: 7 * 24 * 60 * 60 * 1000,
  月: 30 * 24 * 60 * 60 * 1000,
  年: 365 * 24 * 60 * 60 * 1000,
};

function relativeTimeToDate(timeStr: string): number | undefined {
  const match = timeStr.match(/^(\d+)\s*([秒天周月年]|分钟|小时)/);
  if (!match) return undefined;
  const num = Number.parseInt(match[1], 10);
  const msAgo = num * (UNITS[match[2]] ?? 0);
  return Date.now() - msAgo;
}

@Injectable()
@HotSource({
  name: 'ghxi',
  title: '观海看点',
  type: '最新',
  link: 'https://www.ghxi.com/',
})
export class GhxiSource implements HotListSource {
  private readonly logger = new Logger(GhxiSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: 'https://www.ghxi.com/category/all',
        noCache: noCache ?? options.noCache,
        ttl: 1800,
      });
      const $ = load(result.data);
      const data: HotListItem[] = [];
      // 站点已改用 WordPress AeroCorePro 主题（2026-11 验证）：
      // 旧结构 .sec-panel .sec-panel-body .post-loop li 已失效，
      // 新结构为 .article-list .article-item。
      $('.article-list .article-item').each((_, elem) => {
        const title = $(elem).find('.article-item__title').text().trim();
        const desc = $(elem).find('.article-item__excerpt').text().trim();
        const date = $(elem).find('.article-item__date').text().trim();
        const url = $(elem).find('.article-item__title a').attr('href');
        if (!url || !title) return;
        // 新结构是绝对日期（2026-11-24），relativeTimeToDate 只处理相对时间，
        // 绝对日期直接 Date.parse。
        const pubDate =
          relativeTimeToDate(date) ?? (Date.parse(date) || undefined);
        data.push(
          toHotListItem({
            id: url,
            title,
            url,
            desc: desc || undefined,
            pubDate,
          }),
        );
      });
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `观海看点抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
