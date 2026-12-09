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

// 移植自 newsnow: server/sources/ifeng.ts （从页面内嵌 allData 变量提取）

@Injectable()
@HotSource({
  name: 'ifeng',
  title: '凤凰网',
  type: '热点资讯',
  link: 'https://www.ifeng.com/',
})
export class IfengSource implements HotListSource {
  private readonly logger = new Logger(IfengSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: 'https://www.ifeng.com/',
        noCache: noCache ?? options.noCache,
        ttl: 1800,
      });
      const match = /var\s+allData\s*=\s*(\{[\s\S]*?\});/.exec(result.data);
      if (!match) {
        return {
          data: [],
          fromCache: result.fromCache,
          updateTime: result.updateTime,
        };
      }
      const realData = JSON.parse(match[1]);
      const rawNews = (realData?.hotNews1 ?? []) as {
        url: string;
        title: string;
        newsTime: string;
      }[];
      const data: HotListItem[] = rawNews.map((hotNews) =>
        toHotListItem({
          id: hotNews.url,
          title: hotNews.title,
          url: hotNews.url,
          pubDate: hotNews.newsTime,
        }),
      );
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `凤凰网抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
