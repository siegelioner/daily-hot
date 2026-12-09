import { Injectable, Logger } from '@nestjs/common';
import { load } from 'cheerio';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListGetListResponse,
  HotListItem,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 baiwumm/daily-trending: src/app/api/dongchedi/route.ts

@Injectable()
@HotSource({
  name: 'dongchedi',
  title: '懂车帝',
  type: '今日要闻',
  link: 'https://www.dongchedi.com/',
})
export class DongchediSource implements HotListSource {
  private readonly logger = new Logger(DongchediSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<string>({
        url: 'https://www.dongchedi.com/',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
        // 随机 UA 中的 iPhone/Android UA 会让懂车帝返回 ~3.7KB 移动反爬页，
        // 不含 __NEXT_DATA__，导致 JSON.parse 失败；此处固定桌面 Chrome UA。
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
        },
        responseType: 'text',
      });
      const $ = load(result.data);
      const json = $('script#__NEXT_DATA__').contents().text();
      const data = JSON.parse(json);
      const todayNews = data?.props?.pageProps?.todayNews;
      const articles = [
        ...(todayNews?.head_article ?? []),
        ...(todayNews?.content_article ?? []),
      ];
      const data2: HotListItem[] = articles.map((v: any, idx: number) =>
        toHotListItem({
          id: v.gid_str ?? idx + 1,
          title: v.title,
          url: `https://www.dongchedi.com/article/${v.gid_str}`,
          mobileUrl: `https://www.dongchedi.com/article/${v.gid_str}`,
        }),
      );
      return {
        data: data2,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `懂车帝抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
