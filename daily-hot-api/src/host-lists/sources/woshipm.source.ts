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

// 移植自 baiwumm/daily-trending: src/app/api/woshipm/route.ts

@Injectable()
@HotSource({
  name: 'woshipm',
  title: '人人都是产品经理',
  type: '热榜',
  link: 'https://www.woshipm.com/',
})
export class WoshipmSource implements HotListSource {
  private readonly logger = new Logger(WoshipmSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<any>({
        url: 'https://www.woshipm.com/api2/app/article/popular/daily',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
      });
      const body = result.data;
      if (body?.CODE !== 200 || !Array.isArray(body.RESULT)) {
        return {
          data: [],
          fromCache: result.fromCache,
          updateTime: result.updateTime,
        };
      }
      const data: HotListItem[] = body.RESULT.map((v: any) => {
        const d = v.data ?? {};
        const url = `https://www.woshipm.com/${d.type}/${d.id}.html`;
        return toHotListItem({
          id: d.id,
          title: d.articleTitle,
          desc: d.articleSummary,
          cover: d.imageUrl,
          hot: v.scores,
          url,
          mobileUrl: url,
        });
      });
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `人人都是产品经理抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
