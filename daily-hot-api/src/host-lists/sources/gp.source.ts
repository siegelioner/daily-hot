import { Injectable, Logger } from '@nestjs/common';
import { load } from 'cheerio';
import * as iconv from 'iconv-lite';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListGetListResponse,
  HotListItem,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 baiwumm/daily-trending: src/app/api/gp/route.ts （GBK 编码）

@Injectable()
@HotSource({
  name: 'gp',
  title: '和平精英',
  type: '官方资讯',
  link: 'https://gp.qq.com/',
})
export class GpSource implements HotListSource {
  private readonly logger = new Logger(GpSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<ArrayBuffer>({
        url: 'https://gp.qq.com/main.shtml',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
        responseType: 'arraybuffer',
      });
      const html = iconv.decode(Buffer.from(result.data), 'gbk');
      const $ = load(html);
      const seen = new Set<string>();
      const data: HotListItem[] = [];
      $('a[href*="/gicp/news/"]').each((_, el) => {
        const dom = $(el);
        const href = dom.attr('href') || '';
        const id = href.match(/\/(\d+)\.html/)?.[1];
        const title = (
          dom.find('.sec2-sub-text').text() ||
          dom.find('.sec2-info-body-text').text() ||
          dom.attr('title') ||
          ''
        )
          .replace(/\s+/g, ' ')
          .trim();
        if (!id || !title || seen.has(id)) return;
        seen.add(id);
        const date = dom.find('.sec2-info-time-text').text().trim();
        let articleUrl = href;
        try {
          articleUrl = new URL(href, 'https://gp.qq.com/').toString();
        } catch {
          // 保留原 href
        }
        data.push(
          toHotListItem({
            id,
            title,
            tip: date || undefined,
            url: articleUrl,
            mobileUrl: articleUrl,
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
        `和平精英抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
