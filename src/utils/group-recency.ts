/**
 * 分组呈现时「哪一段先出现」的统一口径。
 *
 * 全站默认排序都是「最近更新在前」：段与段之间不比分类清单的先后，
 * 而是比各段里最新一条的时间。段内顺序不在这里改——调用方传进来的段
 * 应已按同一时间口径排好，这里只把段整体挪位置。
 */

/** ISO 时间串的毫秒值；空串或解析不出来按 0（与各页「缺时间沉最后」的排序口径一致） */
export const isoMs = (iso: string | null): number => {
  if (iso === null || iso === '') {
    return 0;
  }

  const parsed = Date.parse(iso);

  return Number.isNaN(parsed) ? 0 : parsed;
};

/** 一组里最新一条的毫秒时间：空组与时间全缺失时返回 -Infinity（沉到最后） */
export const newestMsIn = <Row>(
  rows: readonly Row[],
  timeOf: (row: Row) => number,
): number =>
  rows.reduce(
    (newest, row) => Math.max(newest, timeOf(row)),
    Number.NEGATIVE_INFINITY,
  );

/**
 * 段按「组内最新一条的时间」倒序排；空段时间视为最早，同刻保持入参先后。
 * `newestOf` 由调用方给，带子段的层级可以自己把子孙算进去。
 */
export const sortGroupsByRecency = <Group>(
  groups: readonly Group[],
  newestOf: (group: Group) => number,
): Group[] =>
  groups.toSorted((left, right) => {
    const leftMs = newestOf(left);
    const rightMs = newestOf(right);

    if (leftMs === rightMs) {
      return 0;
    }

    return rightMs > leftMs ? 1 : -1;
  });

/**
 * 段排序的第二口径：`pinnedKeys` 列出的段恒排最前（按清单先后），其余段仍按段内最新时间倒序。
 * 不给 `pinnedKeys` 时退化为纯时间倒序；`keyOf` 取段的键，段类型由调用方定。
 */
export const sortGroupsWithPinned = <Group>(
  groups: readonly Group[],
  newestOf: (group: Group) => number,
  keyOf: (group: Group) => string,
  pinnedKeys: readonly string[] = [],
): Group[] => {
  if (pinnedKeys.length === 0) {
    return sortGroupsByRecency(groups, newestOf);
  }

  const pinnedOrder = new Map(pinnedKeys.map((key, index) => [key, index]));
  const pinned = groups.filter((group) => pinnedOrder.has(keyOf(group)));
  const rest = groups.filter((group) => !pinnedOrder.has(keyOf(group)));

  const pinnedSorted = pinned.toSorted(
    (left, right) =>
      (pinnedOrder.get(keyOf(left)) ?? 0) - (pinnedOrder.get(keyOf(right)) ?? 0),
  );

  return [...pinnedSorted, ...sortGroupsByRecency(rest, newestOf)];
};

/**
 * 段序的第三口径：文件夹自成一段时，把它插到固定段之后。
 *
 * `sections` 应已按 `sortGroupsWithPinned` 排好（固定段在最前）；这里只决定「文件夹」段落哪儿——
 * 固定段恒在它上面，其余条目段仍在它下面。不给固定段时文件夹仍在最前（与文件页同一档）。
 */
export const insertFolderSection = <Section>(
  sections: readonly Section[],
  folder: Section | null,
  keyOf: (section: Section) => string,
  pinnedKeys: readonly string[] = [],
): Section[] => {
  if (folder === null) {
    return [...sections];
  }

  const firstOther = sections.findIndex(
    (section) => !pinnedKeys.includes(keyOf(section)),
  );

  return firstOther === -1
    ? [...sections, folder]
    : [
        ...sections.slice(0, firstOther),
        folder,
        ...sections.slice(firstOther),
      ];
};
