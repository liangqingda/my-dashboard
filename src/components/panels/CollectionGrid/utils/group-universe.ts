/**
 * 这一页分组段的全集：收起集合按它清掉已经不存在的段键
 * （某个组从页面上没了，别把它的收起状态一直留着）。
 *
 * 两条口径都收在这里：
 * - 按「整页的数据」算，不按当前这一层——下钻一层缺某段不算移除；
 * - 「文件夹」是网格 / 表格的结构段，由这里统一带上，页面只管条目段。
 *
 * 数据还没读到时返回空数组：这时不清，免得把刚存下的状态一次清光。
 */

import { FOLDER_SECTION_KEY } from '../constants';

/** 条目里实际还会出现的段键（按访问器逐条取、去重） */
const entryGroupKeysOf = <Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): string[] => [...new Set(items.map(keyOf))];

/**
 * 这一页分组段的全集：条目里实际会出现的段键，加上「文件夹」这一结构段。
 * 页面把它交给 `useGroupCollapse`，存储里不再出现的段键就会被清掉。
 */
export const groupUniverseOf = <Item>(
  items: readonly Item[],
  keyOf: (item: Item) => string,
): string[] =>
  items.length === 0
    ? []
    : [FOLDER_SECTION_KEY, ...entryGroupKeysOf(items, keyOf)];
