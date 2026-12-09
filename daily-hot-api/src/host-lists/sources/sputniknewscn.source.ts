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

// 移植自 newsnow: server/sources/sputniknewscn.ts

@Injectable()
@HotSource({
  name: 'sputniknewscn',
  title: '卫星通讯社',
  type: '最新',
  link: 'https://sputniknews.cn/',
})
export class SputniknewscnSource implements HotListSource {
  private readonly logger = new Logger(SputniknewscnSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: 'https://sputniknews.cn/services/widget/lenta/',
        noCache: noCache ?? options.noCache,
        ttl: 600,
      });
      const $ = load(result.data);
      const data: HotListItem[] = [];
      $('.lenta__item').each((_, el) => {
        const $el = $(el);
        const $a = $el.find('a');
        const url = $a.attr('href');
        const title = $a.find('.lenta__item-text').text();
        const date = $a.find('.lenta__item-date').attr('data-unixtime');
        if (url && title && date) {
          data.push(
            toHotListItem({
              id: url,
              title,
              url: `https://sputniknews.cn${url}`,
              pubDate: Number(`${date}000`),
            }),
          );
        }
      });
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `卫星通讯社抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
