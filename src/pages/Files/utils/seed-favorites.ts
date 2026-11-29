import type { FavoriteEntry } from '../types';

/**
 * 内置收藏的一次性投放：只把「没投放记录、当前列表里也没有」的默认项补进来，
 * 并把全部默认项记进投放记录——用户之后手动删掉，不会再自己长回来。
 *
 * 纯函数，落盘交给调用方；`defaults` 由页面常量传进来，便于单独核对。
 */
export const seedDefaultFavorites = (
  list: readonly FavoriteEntry[],
  seeded: readonly string[],
  defaults: readonly FavoriteEntry[],
): {
  /** 有没有新投放的默认项：false 时 `list` / `seeded` 与入参等价，调用方不必回写 */
  changed: boolean;
  list: FavoriteEntry[];
  seeded: string[];
} => {
  const known = new Set(seeded);
  const paths = new Set(list.map((entry) => entry.path));
  const pending = defaults.filter((entry) => !known.has(entry.path));

  return {
    changed: pending.length > 0,
    list: [...list, ...pending.filter((entry) => !paths.has(entry.path))],
    seeded: [...seeded, ...pending.map((entry) => entry.path)],
  };
};
