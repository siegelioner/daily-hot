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

// 移植自 baiwumm/daily-trending: src/app/api/douban-book/route.ts

const BOOK_TYPES = ['fiction', 'nonfiction'] as const;

@Injectable()
@HotSource({
  name: 'douban-book',
  title: '豆瓣读书',
  type: '热门图书',
  link: 'https://book.douban.com/',
  description: '豆瓣读书虚构+非虚构热门榜',
})
export class DoubanBookSource implements HotListSource {
  private readonly logger = new Logger(DoubanBookSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const responses = await Promise.all(
        BOOK_TYPES.map((type) =>
          this.httpService.get<any>({
            url: `https://m.douban.com/rexxar/api/v2/subject_collection/book_${type}/items?start=0&count=50`,
            noCache: noCache ?? options.noCache,
            ttl: 3600,
            headers: { Referer: `https://m.douban.com/book/${type}` },
          }),
        ),
      );

      const seen = new Set<string>();
      const data: HotListItem[] = responses
        .flatMap((r): any[] =>
          Array.isArray(r.data?.subject_collection_items)
            ? r.data.subject_collection_items
            : [],
        )
        .filter((v: any) => {
          if (!v?.id || seen.has(String(v.id))) return false;
          seen.add(String(v.id));
          return true;
        })
        .map((v: any) =>
          toHotListItem({
            id: v.id,
            title: v.title,
            desc: v.info || undefined,
            cover: typeof v.cover === 'string' ? v.cover : v.cover?.url,
            hot: v.rating?.value ? `${v.rating.value}分` : undefined,
            url: `https://book.douban.com/subject/${v.id}/`,
            mobileUrl: `https://m.douban.com/book/subject/${v.id}/`,
          }),
        );

      return {
        data,
        fromCache: responses.every((r) => r.fromCache),
        updateTime: responses[0]?.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `豆瓣读书抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
