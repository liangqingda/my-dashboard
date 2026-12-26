import { useCallback, useMemo, useState } from 'react';

/** 首次进来展开哪几段：全展开 / 只展开顺序上的第一段 */
export type GroupOpenDefault = 'all' | 'first';

/**
 * 分组折叠的口径：默认是「全展开、各段独立」——不传就是原来那一份行为。
 * 组多、一屏放不下的页面（程序坞页）才改口径：只展开第一段，或打开一组时收起其它组。
 */
export type GroupCollapseOptions<Key extends string> = {
  /** 段键，按页面上的渲染顺序给：`defaultOpen: 'first'` 与「只留一组」都按这份顺序认 */
  keys?: readonly Key[];
  /** 首次进来展开哪几段：默认 `all`，所有段都摊开 */
  defaultOpen?: GroupOpenDefault;
  /** 打开某一段时是否收起其它已展开的段（手风琴）：默认否，各段各管各的 */
  accordion?: boolean;
};

/** 一份空集合：默认全展开时共用这一份，不每次新建 */
const EMPTY_COLLAPSED: ReadonlySet<never> = new Set();

/**
 * 分组折叠状态：只留在会话内，不持久化；同一页面的多种视图（网格 / 表格 / 列表段）
 * 共用同一份收起集合。收起哪几段由调用方渲染时读取，切换只改集合本身。
 *
 * 键类型由调用方给定（各页的分组键不同），本层只做集合增删。
 * 初始收起只在「还没人动过」时按 `defaultOpen` 现算：用户一改就落成显式集合，
 * 之后段增减（条目被移走）不再按默认重算，免得手上开着的那组自己弹回来。
 */
export const useGroupCollapse = <K extends string>(
  options: GroupCollapseOptions<K> = {},
) => {
  const { accordion = false, defaultOpen = 'all', keys } = options;

  /** 显式收起集合；`null` = 还没人动过，收起哪几段按 `defaultOpen` 算 */
  const [collapsed, setCollapsed] = useState<ReadonlySet<K> | null>(null);

  const initialCollapsed = useMemo<ReadonlySet<K>>(() => {
    /** 只剩一段（或没有顺序可依）时「只展开第一段」与全展开是同一件事，不必另算 */
    if (defaultOpen === 'all' || keys === undefined || keys.length <= 1) {
      return EMPTY_COLLAPSED;
    }

    return new Set(keys.slice(1));
  }, [defaultOpen, keys]);

  const collapsedGroups = collapsed ?? initialCollapsed;

  const toggleGroup = useCallback(
    (key: K) => {
      setCollapsed((prev) => {
        const current = prev ?? initialCollapsed;

        if (current.has(key)) {
          /** 这一段收着 → 展开它；「只留一组」时其它段一起收起，只露这一组 */
          if (accordion && keys !== undefined) {
            return new Set(keys.filter((other) => other !== key));
          }

          const next = new Set(current);

          next.delete(key);

          return next;
        }

        /** 这一段展开着 → 只收起它自己，别的段保持原样 */
        const next = new Set(current);

        next.add(key);

        return next;
      });
    },
    [accordion, initialCollapsed, keys],
  );

  return { collapsedGroups, toggleGroup };
};
