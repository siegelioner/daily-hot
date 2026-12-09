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

// 移植自 baiwumm/daily-trending: src/app/api/zzz/route.ts + src/lib/miyoushe.ts
// gids=8 绝区零，site=zz

@Injectable()
@HotSource({
  name: 'zzz',
  title: '绝区零',
  type: '官方公告',
  link: 'https://www.miyoushe.com/zz/',
})
export class ZzzSource implements HotListSource {
  private readonly logger = new Logger(ZzzSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const url =
        'https://bbs-api-static.miyoushe.com/painter/wapi/getNewsList?client_type=4&gids=8&last_id=&page_size=20&type=1';
      const result = await this.httpService.get<any>({
        url,
        noCache: noCache ?? options.noCache,
        ttl: 3600,
      });
      const body = result.data;
      if (body?.retcode !== 0 || !Array.isArray(body?.data?.list)) {
        return {
          data: [],
          fromCache: result.fromCache,
          updateTime: result.updateTime,
        };
      }
      const data: HotListItem[] = body.data.list.map(({ post }: any) =>
        toHotListItem({
          id: post.post_id,
          title: post.subject,
          desc: post.summary,
          cover: post.cover,
          pubDate: post.created_at,
          url: `https://www.miyoushe.com/zz/article/${post.post_id}`,
          mobileUrl: `https://m.miyoushe.com/zz/#/article/${post.post_id}`,
        }),
      );
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `绝区零抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
