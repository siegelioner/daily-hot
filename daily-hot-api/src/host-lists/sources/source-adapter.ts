import { HotListItem } from '../interfaces/hot-list.interface';

/**
 * 跨项目移植源的字段适配层。
 * 将 daily-trending / newsnow 的条目结构统一映射为基座的 HotListItem。
 * 本文件不带 @HotSource 装饰器，不会被注册为源。
 */
export interface RawItem {
  id: string | number;
  title: string;
  url: string;
  mobileUrl?: string;
  desc?: string;
  cover?: string;
  author?: string;
  hot?: number | string;
  pubDate?: number | string;
  tip?: string;
}

/** 时间字符串/时间戳 → 毫秒时间戳，解析失败返回 undefined */
export function parseTimestamp(
  value: number | string | undefined,
): number | undefined {
  if (value == null) return undefined;
  const ts = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ts) ? ts : undefined;
}

/**
 * 统一映射。注意：
 * - mobileUrl 必填，缺失时用 url 兜底
 * - newsnow 的 extra.diff 是名次涨跌，不是热度，禁止映射为 hot
 */
export function toHotListItem(r: RawItem): HotListItem {
  return {
    id: r.id,
    title: r.title,
    url: r.url,
    mobileUrl: r.mobileUrl || r.url,
    desc: r.desc || undefined,
    cover: r.cover || undefined,
    author: r.author || undefined,
    hot: r.hot,
    timestamp: parseTimestamp(r.pubDate ?? r.tip),
  };
}
