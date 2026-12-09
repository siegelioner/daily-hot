import { HttpClientService } from '../../http/http.service';
import { HotListItem } from '../interfaces/hot-list.interface';
import { GetListOptions } from './source.types';
import { parseTimestamp, toHotListItem } from './source-adapter';
import { parseRSS } from 'src/utils/parseRSS';

/**
 * RSS 源的通用抓取逻辑。
 * 用于 aihot / solidot / kaopu / freebuf 等以 XML feed 为上游的源。
 */
export async function fetchRssItems(
  httpService: HttpClientService,
  url: string,
  options: GetListOptions = {},
  noCache?: boolean,
  ttl = 1800,
): Promise<{
  data: HotListItem[];
  fromCache: boolean;
  updateTime: string;
}> {
  const result = await httpService.get<string>({
    url,
    noCache: noCache ?? options.noCache,
    ttl,
    responseType: 'text',
    retries: 3,
  });
  const items = await parseRSS(result.data);
  const data: HotListItem[] = items
    .map((item) =>
      toHotListItem({
        id: item.guid || item.link || item.title || '',
        title: item.title ?? '',
        url: item.link ?? '',
        desc: item.contentSnippet,
        author: item.author,
        pubDate: parseTimestamp(item.pubDate),
      }),
    )
    .filter((item) => item.title && item.url);
  return { data, fromCache: result.fromCache, updateTime: result.updateTime };
}
