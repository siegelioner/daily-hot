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

// 移植自 newsnow: server/sources/mktnews.ts （flash 快讯）

@Injectable()
@HotSource({
  name: 'mktnews',
  title: 'MKTNews',
  type: '快讯',
  link: 'https://mktnews.net/',
})
export class MktnewsSource implements HotListSource {
  private readonly logger = new Logger(MktnewsSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<any>({
        url: 'https://api.mktnews.net/api/flash?type=0&limit=50',
        noCache: noCache ?? options.noCache,
        ttl: 300,
        headers: {
          Origin: 'https://mktnews.net',
          Referer: 'https://mktnews.net/',
        },
      });
      const body = result.data;
      if (!Array.isArray(body?.data)) {
        return {
          data: [],
          fromCache: result.fromCache,
          updateTime: result.updateTime,
        };
      }
      const data: HotListItem[] = body.data
        .sort(
          (a: any, b: any) =>
            new Date(b.time).getTime() - new Date(a.time).getTime(),
        )
        .map((item: any) => {
          const content = item.data?.content ?? '';
          const title =
            item.data?.title ||
            content.match(/^【([^】]*)】(.*)$/)?.[1] ||
            content;
          return toHotListItem({
            id: item.id,
            title,
            desc: item.important === 1 ? content : undefined,
            pubDate: item.time,
            url: `https://mktnews.net/flashDetail.html?id=${item.id}`,
          });
        });
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `MKTNews抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
