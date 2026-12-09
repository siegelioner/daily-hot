import { Injectable, Logger } from '@nestjs/common';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import { HotListGetListResponse } from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { fetchRssItems } from './rss-adapter';

// RSS 源，移植自 newsnow
@Injectable()
@HotSource({
  name: 'kaopu',
  title: '靠谱新闻',
  type: '资讯',
  link: 'https://kaopu.news/',
})
export class KaopuSource implements HotListSource {
  private readonly logger = new Logger(KaopuSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      return await fetchRssItems(
        this.httpService,
        'https://kaopunews.com/feed.xml',
        options,
        noCache,
        1800,
      );
    } catch (error) {
      this.logger.error(
        `靠谱新闻抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
