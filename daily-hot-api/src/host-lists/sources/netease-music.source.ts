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

// 移植自 baiwumm/daily-trending: src/app/api/netease-music/route.ts

@Injectable()
@HotSource({
  name: 'netease-music',
  title: '网易云音乐',
  type: '热歌榜',
  link: 'https://music.163.com/',
  description: '网易云音乐飙升榜',
})
export class NeteaseMusicSource implements HotListSource {
  private readonly logger = new Logger(NeteaseMusicSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<any>({
        url: 'https://music.163.com/api/playlist/detail?id=3778678',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
        headers: {
          Referer: 'https://music.163.com/',
        },
      });

      const body = result.data;
      if (body?.code !== 200 || !Array.isArray(body?.result?.tracks)) {
        return {
          data: [],
          fromCache: result.fromCache,
          updateTime: result.updateTime,
        };
      }

      const data: HotListItem[] = body.result.tracks.map((v: any) =>
        toHotListItem({
          id: v.id,
          title: v.name,
          cover: v.album?.picUrl,
          url: `https://music.163.com/#/song?id=${v.id}`,
          mobileUrl: `https://music.163.com/m/song?id=${v.id}`,
        }),
      );

      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `网易云音乐抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
