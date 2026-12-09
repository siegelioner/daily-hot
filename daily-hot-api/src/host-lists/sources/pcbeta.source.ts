import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { HotSource } from '../decorators/hot-source.decorator';
import { HotListSource } from '../interfaces/hot-list-source.interface';
import { HotListGetListResponse } from '../interfaces/hot-list.interface';
import { HttpClientService } from '../../http/http.service';
import { GetListOptions } from './source.types';
import { parseRSS } from 'src/utils/parseRSS';
import { parseTimestamp, toHotListItem } from './source-adapter';

// 移植自 newsnow: server/sources/pcbeta.ts （Win11 板块 RSS）
// 远景论坛有自适应反爬：首次请求返回 JS 挑战页，需先 POST /__access_review
// 提交环境验证拿到 Cookie，再带 Cookie 请求才能拿到真正的 RSS。
// 实测（2026-11-24）：environment 验证即可放行，无需滑块。

const BASE = 'https://bbs.pcbeta.com';
const RSS_URL = `${BASE}/forum.php?mod=rss&fid=563&auth=0`;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

@Injectable()
@HotSource({
  name: 'pcbeta',
  title: '远景论坛',
  type: 'Win11',
  link: 'https://bbs.pcbeta.com/',
  description: '远景论坛 Windows11 板块最新（含反爬环境验证握手）',
})
export class PcbetaSource implements HotListSource {
  private readonly logger = new Logger(PcbetaSource.name);

  constructor(
    private readonly httpService: HttpClientService,
    private readonly axios: HttpService,
  ) {}

  /** 从 set-cookie 响应头提取 Cookie 串 */
  private static cookiesFrom(headers: Record<string, unknown>): string {
    const raw = headers?.['set-cookie'];
    const list: string[] = Array.isArray(raw)
      ? raw.map((c) => String(c))
      : typeof raw === 'string'
        ? [raw]
        : [];
    return list
      .map((c) => c.split(';')[0])
      .filter(Boolean)
      .join('; ');
  }

  /** 请求 RSS，必要时先完成 environment 挑战，返回 RSS 文本 */
  private async fetchRssText(): Promise<string> {
    let cookie = '';
    // 第一次请求
    let res = await firstValueFrom(
      this.axios.get<string>(RSS_URL, {
        headers: { 'User-Agent': UA, ...(cookie ? { Cookie: cookie } : {}) },
        timeout: 12000,
        validateStatus: () => true,
        responseType: 'text',
      }),
    );
    let text = typeof res.data === 'string' ? res.data : String(res.data ?? '');

    // 若返回挑战页，提交 environment 验证并重试一次
    if (!text.includes('<rss')) {
      cookie = PcbetaSource.cookiesFrom(res.headers as Record<string, unknown>);
      if (
        text.includes('action=environment') ||
        text.includes('__access_review')
      ) {
        const review = await firstValueFrom(
          this.axios.post(
            `${BASE}/__access_review`,
            new URLSearchParams({
              action: 'environment',
              platform: 'MacIntel',
              webdriver: '0',
              headless: '0',
              cdp: '0',
            }).toString(),
            {
              headers: {
                'User-Agent': UA,
                'Content-Type': 'application/x-www-form-urlencoded',
                ...(cookie ? { Cookie: cookie } : {}),
              },
              timeout: 12000,
              validateStatus: () => true,
            },
          ),
        );
        const merged = PcbetaSource.cookiesFrom(
          review.headers as Record<string, unknown>,
        );
        if (merged) cookie = cookie ? `${cookie}; ${merged}` : merged;
      }
      // 带 Cookie 重试
      res = await firstValueFrom(
        this.axios.get<string>(RSS_URL, {
          headers: { 'User-Agent': UA, ...(cookie ? { Cookie: cookie } : {}) },
          timeout: 12000,
          validateStatus: () => true,
          responseType: 'text',
        }),
      );
      text = typeof res.data === 'string' ? res.data : String(res.data ?? '');
    }
    return text;
  }

  async getList(
    options: GetListOptions = {},
    noCache?: boolean,
  ): Promise<HotListGetListResponse> {
    // 该源自管理请求（含反爬握手），不走 HttpClientService 缓存，参数仅保留接口签名
    void options;
    void noCache;
    try {
      const text = await this.fetchRssText();
      if (!text.includes('<rss')) {
        this.logger.warn('远景论坛返回非 RSS（挑战未通过）');
        return { data: [] };
      }
      const items = await parseRSS(text);
      const data = items
        .map((item) =>
          toHotListItem({
            id: item.guid || item.link || item.title || '',
            title: item.title ?? '',
            url: item.link ?? '',
            desc: item.contentSnippet,
            pubDate: parseTimestamp(item.pubDate),
          }),
        )
        .filter((item) => item.title && item.url);
      return {
        data,
        fromCache: false,
        updateTime: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        `远景论坛抓取失败: ${error instanceof Error ? error.message : error}`,
      );
      return { data: [] };
    }
  }
}
