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

// 移植自 baiwumm/daily-trending: src/app/api/arknights/route.ts

interface ArknightsNewsItem {
  cid: string;
  title: string;
  brief?: string;
  cover?: string;
  displayTime?: number;
}

@Injectable()
@HotSource({
  name: 'arknights',
  title: '明日方舟',
  type: '官方公告',
  link: 'https://ak.hypergryph.com/',
})
export class ArknightsSource implements HotListSource {
  private readonly logger = new Logger(ArknightsSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const responses = await Promise.all(
        [1, 2].map((page) =>
          this.httpService.get<any>({
            url: `https://ak.hypergryph.com/api/news?page=${page}`,
            noCache: noCache ?? options.noCache,
            ttl: 3600,
          }),
        ),
      );
      const seen = new Set<string>();
      const data: HotListItem[] = responses
        .flatMap((r) =>
          r.data?.code === 0 && Array.isArray(r.data?.data?.list)
            ? (r.data.data.list as ArknightsNewsItem[])
            : [],
        )
        .filter((item) => {
          if (seen.has(item.cid)) return false;
          seen.add(item.cid);
          return true;
        })
        .map((v) =>
          toHotListItem({
            id: v.cid,
            title: v.title,
            desc: v.brief,
            cover: v.cover,
            pubDate: v.displayTime,
            url: `https://ak.hypergryph.com/news/${v.cid}`,
            mobileUrl: `https://ak.hypergryph.com/news/${v.cid}`,
          }),
        );
      return {
        data,
        fromCache: responses.every((r) => r.fromCache),
        updateTime: responses[0]?.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `明日方舟抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
