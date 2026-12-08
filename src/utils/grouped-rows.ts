/**
 * 分组视图里「屏幕上真正铺出来的行」：不分组时就是全部行，分组时只铺未收起的段。
 *
 * 段头折叠只决定这一段还铺不铺，行序仍由调用方排好——本篇不排序、不去重。
 * 翻篇 / 计数 / 预览列表读的也是这一份：收起一段后还按全套行翻页，会点到看不见的条目。
 * 泛型只要求段带 `key` 与 `rows`：文件页与两张笔记表格的段类型各不相同，共用这一条算式。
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
