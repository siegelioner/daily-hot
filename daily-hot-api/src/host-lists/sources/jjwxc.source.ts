import { Injectable, Logger } from '@nestjs/common';
import { load } from 'cheerio';
import * as iconv from 'iconv-lite';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import {
  HotListGetListResponse,
  HotListItem,
} from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { toHotListItem } from './source-adapter';

// 移植自 baiwumm/daily-trending: src/app/api/jjwxc/route.ts （gb18030 编码）

@Injectable()
@HotSource({
  name: 'jjwxc',
  title: '晋江文学城',
  type: '总分榜',
  link: 'https://www.jjwxc.net/',
})
export class JjwxcSource implements HotListSource {
  private readonly logger = new Logger(JjwxcSource.name);

  constructor(private readonly httpService: HttpClientService) {}

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    try {
      const result = await this.httpService.get<ArrayBuffer>({
        url: 'https://www.jjwxc.net/topten.php?orderstr=7',
        noCache: noCache ?? options.noCache,
        ttl: 3600,
        responseType: 'arraybuffer',
      });
      // 源站为 gb18030，需解码
      const html = iconv.decode(Buffer.from(result.data), 'gb18030');
      const $ = load(html);
      const seen = new Set<string>();
      const data: HotListItem[] = [];
      $('a[href*="onebook.php"]').each((_, el) => {
        const dom = $(el);
        const novelid = (dom.attr('href') || '').match(/novelid=(\d+)/)?.[1];
        const title = dom.text().replace(/\s+/g, ' ').trim();
        if (!novelid || !title || seen.has(novelid)) return;
        seen.add(novelid);
        data.push(
          toHotListItem({
            id: novelid,
            title,
            url: `https://www.jjwxc.net/onebook.php?novelid=${novelid}`,
            mobileUrl: `https://www.jjwxc.net/onebook.php?novelid=${novelid}`,
          }),
        );
      });
      return {
        data,
        fromCache: result.fromCache,
        updateTime: result.updateTime,
      };
    } catch (error) {
      this.logger.error(
        `晋江文学城抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
