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

// 移植自 newsnow: server/sources/fastbull.ts （express 快讯）

const BASE_URL = 'https://www.fastbull.com';

@Injectable()
@HotSource({
  name: 'fastbull',
  title: '法布财经',
  type: '快讯',
  link: BASE_URL,
})
export class FastbullSource implements HotListSource {
  private readonly logger = new Logger(FastbullSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: `${BASE_URL}/cn/express-news`,
        noCache: noCache ?? options.noCache,
        ttl: 300,
      });
      const $ = load(result.data);
      const data: HotListItem[] = [];
      $('.content-list.news-list').each((_, el) => {
        const $el = $(el);
        const a = $el.find('.title_name');
        const url =
          $el.find('[data-href]').attr('data-href') ||
          $el.find('[data-id]').attr('data-id');
        const titleText = a.text();
        const title = titleText.match(/【(.+)】/)?.[1] ?? titleText;
        const date = $el.attr('data-date');
        if (url && title && date) {
          const pathname = url.startsWith('/') ? url : `/cn/fastshort/${url}`;
          data.push(
            toHotListItem({
              id: url,
              title: title.length < 4 ? titleText : title,
              url: BASE_URL + pathname,
              pubDate: Number(date),
            }),
          );
        }
      });
      data.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `法布财经抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
