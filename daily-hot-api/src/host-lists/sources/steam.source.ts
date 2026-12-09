import { Injectable, Logger } from '@nestjs/common';
import * as cheerio from 'cheerio';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListItem,
  HotListGetListResponse,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';

/**
 * Steam 热销榜。
 *
 * 参考 daily-trending-main 的 /api/steam：上游使用 Steam 官方
 * featuredcategories 接口取 top_sellers。但该接口在国内网络不可达，
 * 因此优先抓取蒸汽中国（store.steamchina.com）的热销榜搜索结果，
 * 官方接口保留为兜底。
 */
const STEAM_CHINA_TOP_SELLERS =
  'https://store.steamchina.com/search/?filter=globals&l=schinese';
const STEAM_OFFICIAL_FEATURED =
  'https://store.steampowered.com/api/featuredcategories/?cc=cn&l=schinese';

interface OfficialFeaturedItem {
  id: number;
  name: string;
  url?: string;
  final_price?: number;
  header_image?: string;
}

interface OfficialFeaturedResponse {
  top_sellers?: { items?: OfficialFeaturedItem[] };
}

@Injectable()
@HotSource({
  name: 'steam',
  title: 'Steam',
  type: '热销榜',
  link: 'https://store.steamchina.com/charts/topselling/global',
})
export class SteamSource implements HotListSource {
  private readonly logger = new Logger(SteamSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions,
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      return await this.getChinaTopSellers(noCache);
    } catch (error) {
      this.logger.warn(
        `Steam 中国区热销榜抓取失败，回退官方接口: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return this.getOfficialTopSellers(noCache);
    }
  }

  private async getChinaTopSellers(
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    const result = await this.httpService.get<string>({
      url: STEAM_CHINA_TOP_SELLERS,
      noCache,
      ttl: 60 * 60,
      timeout: 8000,
      retries: 1,
      responseType: 'text',
      headers: {
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      },
    });

    const $ = cheerio.load(result.data);
    const data: HotListItem[] = [];

    $('#search_resultsRows a.search_result_row').each((_, el) => {
      const $el = $(el);
      const id = $el.attr('data-ds-appid') ?? '';
      const title = $el.find('.search_name .title').text().trim();
      if (!id || !title) return;

      const cover = $el.find('.search_capsule img').attr('src') ?? '';
      const price = $el.find('.discount_final_price').first().text().trim();
      const released = $el.find('.search_released').text().trim();
      const url = `https://store.steamchina.com/app/${id}/`;

      data.push({
        id,
        title,
        desc: released || undefined,
        cover,
        // 前端代理层把 author 映射为 tip，用于展示价格
        author: price || undefined,
        url,
        mobileUrl: url,
      });
    });

    if (data.length === 0) {
      throw new Error('Steam 中国区热销榜解析结果为空');
    }

    this.logger.log(`✅ Steam 热销榜抓取成功，共 ${data.length} 条`);
    return {
      data,
      type: '热销榜',
      fromCache: result.fromCache,
      updateTime: result.updateTime,
    };
  }

  private async getOfficialTopSellers(
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    const result = await this.httpService.get<OfficialFeaturedResponse>({
      url: STEAM_OFFICIAL_FEATURED,
      noCache,
      ttl: 60 * 60,
      timeout: 4000,
      retries: 0,
      headers: { Accept: 'application/json' },
    });

    const items = result.data?.top_sellers?.items;
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Steam 官方热销榜为空');
    }

    return {
      data: items.map((item) => {
        const url = item.url || `https://store.steampowered.com/app/${item.id}/`;
        return {
          id: item.id,
          title: item.name,
          cover: item.header_image ?? '',
          author: item.final_price
            ? `¥${Math.round(item.final_price / 100)}`
            : undefined,
          url,
          mobileUrl: url,
        };
      }),
      type: '热销榜',
      fromCache: result.fromCache,
      updateTime: result.updateTime,
    };
  }
}
