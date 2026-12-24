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
