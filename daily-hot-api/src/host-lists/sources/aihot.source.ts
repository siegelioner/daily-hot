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
  name: 'aihot',
  title: 'AIHOT',
  type: 'AI资讯',
  link: 'https://aihot.news/all',
})
export class AihotSource implements HotListSource {
  private readonly logger = new Logger(AihotSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      return await fetchRssItems(
        this.httpService,
        'https://aihot.news/feed/all.xml?aihot_actor=8d0ffb92-7f76-45e4-9d1b-8341f0eabf6c',
        options,
        noCache,
        300,
      );
    } catch (error) {
      this.logger.error(
        `AIHOT抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
