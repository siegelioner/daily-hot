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

// 移植自 newsnow: server/sources/nowcoder.ts

interface Res {
  data: {
    result: { id: string; title: string; type: number; uuid: string }[];
  };
}

@Injectable()
@HotSource({
  name: 'nowcoder',
  title: '牛客',
  type: '热搜',
  link: 'https://www.nowcoder.com/',
})
export class NowcoderSource implements HotListSource {
  private readonly logger = new Logger(NowcoderSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<Res>({
        url: 'https://gw-c.nowcoder.com/api/sparta/hot-search/top-hot-pc?size=20',
        noCache: noCache ?? options.noCache,
        ttl: 600,
      });
      const data: HotListItem[] = (result.data?.data?.result ?? [])
        .map((k) => {
          let url: string | undefined;
          let id: string | undefined;
          if (k.type === 74) {
            url = `https://www.nowcoder.com/feed/main/detail/${k.uuid}`;
            id = k.uuid;
          } else if (k.type === 0) {
            url = `https://www.nowcoder.com/discuss/${k.id}`;
            id = k.id;
          }
          if (!url || !id) return null;
          return toHotListItem({ id, title: k.title, url });
        })
        .filter((v): v is HotListItem => v !== null);
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `牛客抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
