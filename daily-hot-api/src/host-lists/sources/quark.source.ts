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

// 移植自 baiwumm/daily-trending: src/app/api/quark/route.ts

@Injectable()
@HotSource({
  name: 'quark',
  title: '夸克',
  type: '今日热点',
  link: 'https://123.quark.cn/',
})
export class QuarkSource implements HotListSource {
  private readonly logger = new Logger(QuarkSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<any>({
        url: 'https://iflow.quark.cn/iflow/api/v1/article/aggregation?aggregation_id=16665090098771297825&count=50&bottom_pos=0',
        noCache: noCache ?? options.noCache,
        ttl: 1800,
      });
      const body = result.data;
      if (body?.status !== 0 || !Array.isArray(body?.data?.articles)) {
        return {
          data: [],
          fromCache: result.fromCache,
          updateTime: result.updateTime,
        };
      }
      const data: HotListItem[] = body.data.articles.map((v: any) => {
        const url = `https://123.quark.cn/detail?item_id=${v.id}`;
        return toHotListItem({
          id: v.id,
          title: v.title,
          url,
          mobileUrl: url,
          pubDate: v.publish_time,
        });
      });
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `夸克抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
