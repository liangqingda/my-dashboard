/**
 * 分组视图的两条算式：段怎么切（`groupRowsByTag`），以及屏幕上真正铺出来的行
 * （`visibleGroupRows`）。两者都不排段内顺序——行序由调用方按表头 / 页面排序排好。
 */

import { newestMsIn, sortGroupsWithPinned } from '@/utils/group-recency';

/** 一段：段键、段头文案、段内的行 */
export type TaggedRowGroup<Row> = {
  /** 段键：折叠状态按它记 */
  key: string;
  /** 段头文案 */
  label: string;
  /** 段内行，顺序与入参一致 */
  rows: Row[];
};

/**
 * 按条目类型把一层的行切成段：类型由调用方逐行给出（`tagOf`），与网格里的类型段同一套键与文案。
 * `pinnedKeys` 列出的段恒排最前（按清单先后），其余段按段内最近更新时间倒序；段内沿用入参顺序；
 * 没有行的类型不产生段。
 */
export const groupRowsByTag = <Row>(
  rows: readonly Row[],
  tagOf: (row: Row) => { key: string; label: string },
  timeOf: (row: Row) => number,
  pinnedKeys: readonly string[] = [],
): TaggedRowGroup<Row>[] => {
  const buckets = new Map<string, TaggedRowGroup<Row>>();

  for (const row of rows) {
    const { key, label } = tagOf(row);
    const group = buckets.get(key) ?? { key, label, rows: [] };

    group.rows[group.rows.length] = row;
    buckets.set(key, group);
  }

  return sortGroupsWithPinned(
    [...buckets.values()],
    (group) => newestMsIn(group.rows, timeOf),
    (group) => group.key,
    pinnedKeys,
  );
};

/**
 * 分组视图里「屏幕上真正铺出来的行」：不分组时就是全部行，分组时只铺未收起的段。
 *
 * 段头折叠只决定这一段还铺不铺，行序仍由调用方排好——本篇不排序、不去重。
 * 翻篇 / 计数 / 预览列表读的也是这一份：收起一段后还按全套行翻页，会点到看不见的条目。
 * 泛型只要求段带 `key` 与 `rows`：文件页与几张笔记表格的段类型各不相同，共用这一条算式。
 */
export const visibleGroupRows = <
  Row,
  Group extends { key: string; rows: Row[] },
>(
  rows: Row[],
  groups: Group[] | null,
  collapsedGroups: ReadonlySet<string>,
): Row[] =>
  groups === null
    ? rows
    : groups
        .filter((group) => !collapsedGroups.has(group.key))
        .flatMap((group) => group.rows);
