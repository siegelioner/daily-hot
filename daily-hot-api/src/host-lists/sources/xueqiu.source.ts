import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListGetListResponse,
  HotListItem,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 newsnow: server/sources/xueqiu.ts （需先访问首页拿 Cookie）

interface StockRes {
  data: {
    items: {
      code: string;
      name: string;
      percent: number;
      exchange: string;
      ad: number;
    }[];
  };
}

@Injectable()
@HotSource({
  name: 'xueqiu',
  title: '雪球',
  type: '热门股票',
  link: 'https://xueqiu.com/',
})
export class XueqiuSource implements HotListSource {
  private readonly logger = new Logger(XueqiuSource.name);

  constructor(
    private readonly httpService: HttpClientService,
    private readonly axios: HttpService,
  ) {}

  private async getCookies(): Promise<string> {
    try {
      const res = await firstValueFrom(
        this.axios.get('https://xueqiu.com/hq', {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0 Safari/537.36',
          },
          timeout: 8000,
          validateStatus: () => true,
        }),
      );
      const raw = res.headers?.['set-cookie'];
      const list = Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
      return list.map((c) => c.split(';')[0]).join('; ');
    } catch {
      return '';
    }
  }

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const cookie = await this.getCookies();
      const result = await this.httpService.get<StockRes>({
        url: 'https://stock.xueqiu.com/v5/stock/hot_stock/list.json?size=30&_type=10&type=10',
        noCache: noCache ?? options.noCache,
        ttl: 600,
        headers: {
          Referer: 'https://xueqiu.com/',
          ...(cookie ? { Cookie: cookie } : {}),
        },
      });
      const items = result.data?.data?.items ?? [];
      const data: HotListItem[] = items
        .filter((k) => !k.ad)
        .map((k) =>
          toHotListItem({
            id: k.code,
            title: k.name,
            url: `https://xueqiu.com/s/${k.code}`,
            desc: `${k.percent}% ${k.exchange}`,
          }),
        );
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `雪球抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
