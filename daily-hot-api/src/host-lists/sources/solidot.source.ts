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
  name: 'solidot',
  title: 'Solidot',
  type: '科技',
  link: 'https://solidot.org',
})
export class SolidotSource implements HotListSource {
  private readonly logger = new Logger(SolidotSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      return await fetchRssItems(
        this.httpService,
        'https://www.solidot.org/index.rss',
        options,
        noCache,
        1800,
      );
    } catch (error) {
      this.logger.error(
        `Solidot抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
