import { Injectable, Logger } from '@nestjs/common';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListGetListResponse,
  HotListItem,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 newsnow: server/sources/dongqiudi.ts

interface Res {
  articles: {
    id: number;
    title: string;
    share?: string;
    url?: string;
    thumb?: string;
    created_at?: string;
    category?: string;
  }[];
}

@Injectable()
@HotSource({
  name: 'dongqiudi',
  title: '懂球帝',
  type: '头条',
  link: 'https://www.dongqiudi.com/',
})
export class DongqiudiSource implements HotListSource {
  private readonly logger = new Logger(DongqiudiSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<Res>({
        url: 'https://api.dongqiudi.com/app/tabs/web/1.json',
        noCache: noCache ?? options.noCache,
        ttl: 600,
      });
      const data: HotListItem[] = (result.data?.articles ?? [])
        .map((item) =>
          toHotListItem({
            id: item.id,
            title: item.title,
            url:
              item.share ||
              item.url ||
              `https://www.dongqiudi.com/article/${item.id}`,
            cover: item.thumb,
            desc: item.category,
            pubDate: item.created_at,
          }),
        )
        .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `懂球帝抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
