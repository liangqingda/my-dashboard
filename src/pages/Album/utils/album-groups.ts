/**
 * 相册分组：把已按时间倒序排好的媒体切成「平铺 / 类型 / 年 / 月」四种段。
 *
 * 纯函数，不碰 React：输入是条目列表与分组方式，输出是一串带标题的段；
 * 段顺序、段内顺序都沿用输入的倒序，页面只负责折叠与渲染。
 */

import { KIND_LABELS } from '../constants';
import type { AlbumGroup, AlbumGroupMode, AlbumItem } from '../types';

/** 年份段键 */
const yearKey = (date: Date): string => String(date.getFullYear());

/** 月份段键：补零，保证字符串顺序与时间顺序一致 */
const monthKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

/** 年份段标题 */
const yearLabel = (key: string): string => `${key} 年`;

/** 月份段标题 */
const monthLabel = (key: string): string => {
  const [year, month] = key.split('-');

  return `${year} 年 ${Number(month)} 月`;
};

/** 按类型切段：固定「图片 → 视频」，没有的那一类不出段 */
const groupByKind = (items: AlbumItem[]): AlbumGroup[] => {
  const kinds = Object.keys(KIND_LABELS) as (keyof typeof KIND_LABELS)[];

  return kinds
    .map((kind) => ({
      items: items.filter((item) => item.kind === kind),
      key: kind,
      label: KIND_LABELS[kind],
    }))
    .filter((group) => group.items.length > 0);
};

/** 按时间粒度切段：段键从新到旧（输入已倒序），段内保持原顺序 */
const groupByTime = (
  items: AlbumItem[],
  mode: 'year' | 'month',
): AlbumGroup[] => {
  const keyOf = (item: AlbumItem): string => {
    const date = new Date(item.takenMs);

    return mode === 'year' ? yearKey(date) : monthKey(date);
  };

  const keys = [...new Set(items.map(keyOf))];

  return keys.map((key) => ({
    items: items.filter((item) => keyOf(item) === key),
    key,
    label: mode === 'year' ? yearLabel(key) : monthLabel(key),
  }));
};

/**
 * 把媒体切成展示段。
 *
 * @param items 已按时间倒序排好的媒体
 * @param mode 分组方式；`none` 时整份作为一段、页面不画标题
 * @returns 段列表；空列表返回空数组
 */
export const groupAlbumItems = (
  items: AlbumItem[],
  mode: AlbumGroupMode,
): AlbumGroup[] => {
  if (items.length === 0) {
    return [];
  }

  if (mode === 'none') {
    return [{ items, key: 'all', label: '全部' }];
  }

  if (mode === 'type') {
    return groupByKind(items);
  }

  return groupByTime(items, mode);
};
