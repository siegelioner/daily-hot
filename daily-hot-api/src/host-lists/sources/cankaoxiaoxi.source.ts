import { Injectable, Logger } from '@nestjs/common';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import { HotListGetListResponse } from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 newsnow: server/sources/cankaoxiaoxi.ts

interface Res {
  list: {
    data: { id: string; title: string; url: string; publishTime: string };
  }[];
}

@Injectable()
@HotSource({
  name: 'cankaoxiaoxi',
  title: '参考消息',
  type: '热榜',
  link: 'https://china.cankaoxiaoxi.com/',
})
export class CankaoxiaoxiSource implements HotListSource {
  private readonly logger = new Logger(CankaoxiaoxiSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const responses = await Promise.all(
        ['zhongguo', 'guandian', 'gj'].map((k) =>
          this.httpService.get<Res>({
            url: `http://china.cankaoxiaoxi.com/json/channel/${k}/list.json`,
            noCache: noCache ?? options.noCache,
            ttl: 1800,
          }),
        ),
      );
      const items = responses
        .flatMap((r) => (Array.isArray(r.data?.list) ? r.data.list : []))
        .map((k) =>
          toHotListItem({
            id: k.data.id,
            title: k.data.title,
            url: k.data.url,
            pubDate: k.data.publishTime,
          }),
        )
        .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
      return {
        data: items,
        fromCache: responses.every((r) => r.fromCache),
        updateTime: responses[0]?.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `参考消息抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
