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
  name: 'freebuf',
  title: 'Freebuf',
  type: '网络安全',
  link: 'https://www.freebuf.com/',
})
export class FreebufSource implements HotListSource {
  private readonly logger = new Logger(FreebufSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      return await fetchRssItems(
        this.httpService,
        'https://www.freebuf.com/feed',
        options,
        noCache,
        1800,
      );
    } catch (error) {
      this.logger.error(
        `Freebuf抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
