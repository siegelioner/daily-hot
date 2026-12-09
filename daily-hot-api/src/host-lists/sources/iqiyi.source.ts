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

// 移植自 newsnow: server/sources/iqiyi.ts （热播榜）

interface VideoInfo {
  entity_id: number;
  title: string;
  page_url: string;
  showDate?: string;
  desc?: string;
  description?: string;
}

@Injectable()
@HotSource({
  name: 'iqiyi',
  title: '爱奇艺',
  type: '热播榜',
  link: 'https://www.iqiyi.com/',
})
export class IqiyiSource implements HotListSource {
  private readonly logger = new Logger(IqiyiSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const url =
        'https://mesh.if.iqiyi.com/portal/lw/v7/channel/card/videoTab?channelName=recommend' +
        '&data_source=v7_rec_sec_hot_rank_list&tempId=85&count=30&block_id=hot_ranklist' +
        '&device=14a4b5ba98e790dce6dc07482447cf48&from=webapp';
      const result = await this.httpService.get<any>({
        url,
        noCache: noCache ?? options.noCache,
        ttl: 3600,
        headers: { Referer: 'https://www.iqiyi.com' },
      });
      const list: VideoInfo[] = result.data?.items?.[0]?.video?.[0]?.data ?? [];
      const data: HotListItem[] = list.map((item) =>
        toHotListItem({
          id: item.entity_id,
          title: item.title,
          url: item.page_url,
          desc: item.desc,
          pubDate: item.showDate,
        }),
      );
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `爱奇艺抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
