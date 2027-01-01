import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';

import { readStoredString, writeStoredString } from '@/utils/local-storage';

/** 首次进来展开哪几段：全展开 / 只展开顺序上的第一段 */
export type GroupOpenDefault = 'all' | 'first';

/**
 * 当下摊开到什么程度：全都摊开 / 只开了一部分 / 全都收着。
 * 标题栏那枚「全部展开」勾选项的选中 / 半选 / 未选三档就按它算（见 `pages/Shelf`）。
 */
export type GroupOpenState = 'all' | 'none' | 'some';

/**
 * 分组折叠的口径：默认是「全展开、各段独立」——不传就是原来那一份行为。
 * 组多、一屏放不下的页面（置物架页）才改口径：只展开第一段，或打开一组时收起其它组。
 */
export type GroupCollapseOptions<Key extends string> = {
  /** 段键，按页面上的渲染顺序给：`defaultOpen: 'first'` 与「只留一组」都按这份顺序认 */
  keys?: readonly Key[];
  /** 首次进来展开哪几段：默认 `all`，所有段都摊开 */
  defaultOpen?: GroupOpenDefault;
  /** 打开某一段时是否收起其它已展开的段（手风琴）：默认否，各段各管各的 */
  accordion?: boolean;
  /**
   * 收起集合的本地存储键（拼法见 `@/utils/page-storage`）：给了就按页存下来，刷新后保持；
   * 同一页的网格与表格传同一个键，两份 hook 读同一份集合，在一处开合另一处跟着变。
   * 不传就还是只在会话内记着（弹窗、服务页这类没有「页」的地方）。
   */
  storageKey?: string;
  /**
   * 这一页分组段的全集：存储里已经不在这份全集里的段键会一并清掉（某个组从页面上没了，
   * 别把它的收起状态一直留着）。按「整页的数据」算、不按当前这一层——下钻一层缺某段不算移除；
   * 数据还没读到时给空数组，这时不清。
   */
  universeKeys?: readonly Key[];
};

/**
 * 一页的收起集合：同一个存储键的几份 hook（网格一份、表格一份）读同一份，
 * 在一处开合，另一处切回来看到的就是同一个状态。
 * `get()` 为 `null` = 还没人动过，收起哪几段按各实例的 `defaultOpen` 现算。
 */
type CollapseStore = {
  get: () => ReadonlySet<string> | null;
  /** 落成显式集合：写进存储再通知，同页另一份 hook 读到的就是这一份 */
  set: (next: ReadonlySet<string>) => void;
  subscribe: (listener: () => void) => () => void;
};

/**
 * 各页的共享收起集合：按存储键挂一份，卸载也留着，下次进页直接读上一份。
 * 键都是各页 `constants` 里的固定存储键（十来页，数量不随数据涨），不需要淘汰。
 */
const collapseStores = new Map<string, CollapseStore>();

/** 读存储里的收起集合：没写过、被清掉、被手工改坏都返回 null，按默认口径现算 */
const readCollapsed = (storageKey: string): ReadonlySet<string> | null => {
  const raw = readStoredString(storageKey);

  if (raw === null) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed)
      ? new Set(parsed.filter((key): key is string => typeof key === 'string'))
      : null;
  } catch {
    return null;
  }
};

const collapseStoreOf = (storageKey: string): CollapseStore => {
  const existing = collapseStores.get(storageKey);

  if (existing !== undefined) {
    return existing;
  }

  let collapsed = readCollapsed(storageKey);
  const listeners = new Set<() => void>();

  const store: CollapseStore = {
    get: () => collapsed,
    set: (next) => {
      collapsed = next;
      writeStoredString(storageKey, JSON.stringify([...next]));

      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };

  collapseStores.set(storageKey, store);

  return store;
};

/** 清掉页面上已经没有的段键：只按这一页给的全集清，剩下的原样留着 */
const pruneCollapsed = (
  store: CollapseStore,
  universe: readonly string[],
) => {
  const collapsed = store.get();

  if (collapsed === null) {
    return;
  }

  const all = new Set<string>(universe);
  const kept = [...collapsed].filter((key) => all.has(key));

  if (kept.length === collapsed.size) {
    return;
  }

  store.set(new Set(kept));
};

/** 没有存储键的实例不订阅任何东西：给一份稳定的空订阅，不为每帧新建 */
const NO_SUBSCRIBE = () => () => undefined;

/** 没有存储键的实例没有共享读数 */
const getNoSnapshot = () => null;

/** 一份空集合：默认全展开时共用这一份，不每次新建 */
const EMPTY_COLLAPSED: ReadonlySet<never> = new Set();

/**
 * 分组折叠状态：同一页的多种视图（网格 / 表格 / 列表段）共用同一份收起集合；
 * 传了 `storageKey` 就按页记进 localStorage，刷新后保持。
 *
 * 键类型由调用方给定（各页的分组键不同），本层只做集合增删。
 * 初始收起只在「还没人动过」时按 `defaultOpen` 现算：用户一改就落成显式集合（并写进存储），
 * 之后段增减（条目被移走）不再按默认重算，免得手上开着的那组自己弹回来。
 */
export const useGroupCollapse = <K extends string>(
  options: GroupCollapseOptions<K> = {},
) => {
  const {
    accordion = false,
    defaultOpen = 'all',
    keys,
    storageKey,
    universeKeys,
  } = options;

  /** 有存储键的走那一页的共享集合，没有的仍是本组件自己的一份 */
  const store = useMemo(
    () => (storageKey === undefined ? null : collapseStoreOf(storageKey)),
    [storageKey],
  );

  const subscribe = useCallback(
    (listener: () => void) =>
      store === null ? NO_SUBSCRIBE() : store.subscribe(listener),
    [store],
  );
  const getSnapshot = useCallback(() => store?.get() ?? null, [store]);
  const sharedCollapsed = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getNoSnapshot,
  );

  /** 没有存储键的那一份：显式收起集合；`null` = 还没人动过，收起哪几段按 `defaultOpen` 算 */
  const [localCollapsed, setLocalCollapsed] = useState<ReadonlySet<K> | null>(
    null,
  );

  const collapsed = (
    store === null ? localCollapsed : sharedCollapsed
  ) as ReadonlySet<K> | null;

  const initialCollapsed = useMemo<ReadonlySet<K>>(() => {
    /** 只剩一段（或没有顺序可依）时「只展开第一段」与全展开是同一件事，不必另算 */
    if (defaultOpen === 'all' || keys === undefined || keys.length <= 1) {
      return EMPTY_COLLAPSED;
    }

    return new Set(keys.slice(1));
  }, [defaultOpen, keys]);

  const collapsedGroups = collapsed ?? initialCollapsed;

  const commit = useCallback(
    (next: Set<K>) => {
      if (store === null) {
        setLocalCollapsed(next);

        return;
      }

      store.set(next);
    },
    [store],
  );

  /**
   * 页面上已经没有的段键不留在存储里：只按这一页的「全集」清，不按当前这一层；
   * 全集为空（页面数据还没到）时不动，免得把刚存下的状态一次清光。
   * 只清共享集合（有存储键的那一份），本会话里没有存储可清。
   */
  useEffect(() => {
    if (
      store === null ||
      universeKeys === undefined ||
      universeKeys.length === 0
    ) {
      return;
    }

    pruneCollapsed(store, universeKeys);
  }, [collapsed, store, universeKeys]);

  /**
   * 全都摊开 / 只开了一部分 / 全都收着：只数当下还在的段——
   * 某一段的条目被移走后，收起集合里残留的旧键不该把「全部展开」判成半选。
   */
  const openState = useMemo<GroupOpenState>(() => {
    if (keys === undefined || keys.length === 0) {
      return collapsedGroups.size === 0 ? 'all' : 'none';
    }

    let open = 0;

    for (const key of keys) {
      if (!collapsedGroups.has(key)) {
        open += 1;
      }
    }

    if (open === 0) {
      return 'none';
    }

    return open === keys.length ? 'all' : 'some';
  }, [collapsedGroups, keys]);

  /** 全部摊开：清空收起集合；「只留一组」只管逐段点击，这一下是用户明说要全摊开 */
  const expandAll = useCallback(() => {
    commit(new Set<K>());
  }, [commit]);

  /** 全部收齐：按当前渲染顺序收起每一段；没有段键可用时无从收起，保持原状 */
  const collapseAll = useCallback(() => {
    if (keys === undefined) {
      return;
    }

    commit(new Set(keys));
  }, [commit, keys]);

  const toggleGroup = useCallback(
    (key: K) => {
      const current = collapsed ?? initialCollapsed;

      if (current.has(key)) {
        /** 这一段收着 → 展开它；「只留一组」时其它段一起收起，只露这一组 */
        if (accordion && keys !== undefined) {
          commit(new Set(keys.filter((other) => other !== key)));

          return;
        }

        const next = new Set(current);

        next.delete(key);
        commit(next);

        return;
      }

      /** 这一段展开着 → 只收起它自己，别的段保持原样 */
      const next = new Set(current);

      next.add(key);
      commit(next);
    },
    [accordion, collapsed, commit, initialCollapsed, keys],
  );

  return {
    collapseAll,
    collapsedGroups,
    expandAll,
    openState,
    toggleGroup,
  };
};
