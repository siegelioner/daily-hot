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

// 移植自 baiwumm/daily-trending: src/app/api/qq-music/route.ts

@Injectable()
@HotSource({
  name: 'qq-music',
  title: 'QQ音乐',
  type: '热歌榜',
  link: 'https://y.qq.com/',
  description: 'QQ音乐巅峰榜·热歌',
})
export class QqMusicSource implements HotListSource {
  private readonly logger = new Logger(QqMusicSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<any>({
        url: 'https://c.y.qq.com/v8/fcg-bin/fcg_v8_toplist_cp.fcg?topid=26&format=json',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
        headers: { Referer: 'https://y.qq.com/' },
      });

      const body = result.data;
      if (body?.code !== 0 || !Array.isArray(body.songlist)) {
        return {
          data: [],
          fromCache: result.fromCache,
          updateTime: result.updateTime,
        };
      }

      const data: HotListItem[] = body.songlist.map((v: any) => {
        const song = v.data ?? {};
        const singers = (song.singer ?? [])
          .map((s: any): string => String(s.name ?? ''))
          .join('/');
        return toHotListItem({
          id: song.songid,
          title: `${song.songname ?? ''}${singers ? ' - ' + singers : ''}`,
          cover: song.albummid
            ? `https://y.gtimg.cn/music/photo_new/T002R500x500M000${song.albummid}.jpg`
            : undefined,
          url: `https://y.qq.com/n/ryqq/songDetail/${song.songmid}`,
          mobileUrl: `https://y.qq.com/n/ryqq/songDetail/${song.songmid}`,
        });
      });

      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `QQ音乐抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
