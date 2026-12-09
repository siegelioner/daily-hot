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

// 移植自 newsnow: server/sources/chongbuluo.ts （hot 榜）

const BASE_URL = 'https://www.chongbuluo.com/';

@Injectable()
@HotSource({
  name: 'chongbuluo',
  title: '虫部落',
  type: '热门',
  link: BASE_URL,
})
export class ChongbuluoSource implements HotListSource {
  private readonly logger = new Logger(ChongbuluoSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: `${BASE_URL}forum.php?mod=guide&view=hot`,
        noCache: noCache ?? options.noCache,
        ttl: 3600,
      });
      const $ = load(result.data);
      const data: HotListItem[] = [];
      $('.bmw table tr').each((_, elem) => {
        const xst = $(elem).find('.common .xst').text();
        const href = $(elem).find('.common a').attr('href');
        if (!xst || !href) return;
        const url = BASE_URL + href;
        data.push(toHotListItem({ id: url, title: xst, url }));
      });
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `虫部落抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
