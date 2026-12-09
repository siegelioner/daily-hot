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

// 移植自 baiwumm/daily-trending: src/app/api/yjwujian/route.ts

@Injectable()
@HotSource({
  name: 'yjwujian',
  title: '永劫无间',
  type: '官方资讯',
  link: 'https://www.yjwujian.cn/',
})
export class YjwujianSource implements HotListSource {
  private readonly logger = new Logger(YjwujianSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: 'https://www.yjwujian.cn/news/',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
      });
      const $ = load(result.data);
      const seen = new Set<string>();
      const data: HotListItem[] = [];
      $(
        'a[href*="/news/official/"], a[href*="/news/update/"], a[href*="/news/guide/"]',
      ).each((_, el) => {
        const dom = $(el);
        const href = dom.attr('href') || '';
        const match = dom
          .text()
          .replace(/\s+/g, ' ')
          .trim()
          .match(/^(.+?)\s\[(\d{2}-\d{2})\]$/);
        if (!match || seen.has(href)) return;
        seen.add(href);
        data.push(
          toHotListItem({
            id: href,
            title: match[1].trim(),
            tip: match[2],
            url: href,
            mobileUrl: href,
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
        `永劫无间抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
