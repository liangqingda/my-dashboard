/**
 * 集合网格的下钻状态：一棵文件夹树 + 当前打开到哪一层。
 *
 * 树由页面按自己的数据拼（分类 / 目录 / 分组），这里只管三件事：
 * 点开一层、点路径回到某一层、回上一层（`⌘↑` 的落点，页面把它挂到
 * `MenuContentLayout` 的 `onNavigateParent` 上，键位监听不归这里）。
 * 层级键链由外部持有（默认走 URL，见 `useTrailUrl`），本 hook 只按当前键解析路径；
 * 某一层被筛掉或数据刷新后不存在了，就停在还能走到的上一层，不把用户扔回根。
 */

import { useCallback, useMemo } from 'react';

import type { CollectionTrailItem } from '../types';

/** 树上的一个文件夹：本层直属条目 + 子文件夹。条目的形状由页面自己的数据类型决定 */
export type CollectionNode<Entry> = {
  /** 同一父级内唯一的键 */
  key: string;
  /** 文件夹名：也用作路径条上的那一段文案 */
  label: string;
  /** 这棵子树里的条目数：文件夹瓦片上的计数直接用这一份 */
  count: number;
  /** 子文件夹 */
  folders: CollectionNode<Entry>[];
  /** 这一层直属的条目（页面自己的数据类型，网格渲染前再摊成显示用的条目） */
  entries: Entry[];
};

/** 集合网格下钻状态的结果 */
export type UseCollectionTrailResult<Entry> = {
  /** 当前这一层 */
  node: CollectionNode<Entry>;
  /** 顶部路径：第一段是根，最后一段是当前文件夹 */
  trail: CollectionTrailItem[];
  /** 实际走到的层级键链（不含根）：中间层被筛掉时短于传入的键 */
  actualKeys: string[];
  /** 进下一层 */
  openFolder: (key: string) => void;
  /** 还能不能回上一层：已经在根就是 false，页面据此决定 `⌘↑` 挂不挂 */
  canGoUp: boolean;
  /** 回上一层：已经在根不动作 */
  goToParent: () => void;
};

/** 按当前键逐层往下走，走到走不动为止（那一层已经不在当前数据里） */
const resolvePath = <Entry,>(
  current: CollectionNode<Entry>,
  rest: readonly string[],
): CollectionNode<Entry>[] => {
  if (rest.length === 0) {
    return [current];
  }

  const [nextKey, ...remaining] = rest;
  const next = current.folders.find((folder) => folder.key === nextKey);

  return next === undefined
    ? [current]
    : [current, ...resolvePath(next, remaining)];
};

/**
 * @param root 文件夹树根节点
 * @param keys 当前层级键链（不含根），由外部状态持有
 * @param onKeysChange 层级变更回调：把新的键链交回外部状态
 */
export const useCollectionTrail = <Entry>(
  root: CollectionNode<Entry>,
  keys: readonly string[],
  onKeysChange: (keys: string[]) => void,
): UseCollectionTrailResult<Entry> => {
  const path = useMemo(() => resolvePath(root, keys), [keys, root]);

  const node = path[path.length - 1] ?? root;

  const trail = useMemo(
    () =>
      path.map((item, index) => ({
        key: item.key,
        label: item.label,
        onClick:
          index === path.length - 1
            ? undefined
            : () =>
                onKeysChange(
                  path
                    .slice(1, index + 1)
                    .map((folder) => folder.key),
                ),
      })),
    [onKeysChange, path],
  );

  const openFolder = useCallback(
    (key: string) => {
      onKeysChange([...path.slice(1).map((folder) => folder.key), key]);
    },
    [onKeysChange, path],
  );

  /**
   * 回上一层：按解析后的路径砍掉当前这段再交回外部状态。
   * 不能直接砍 `keys` 末尾——中间某段被筛掉时 `keys` 比实际路径长，砍一位会停在原地。
   */
  const goToParent = useCallback(() => {
    onKeysChange(path.slice(1, -1).map((folder) => folder.key));
  }, [onKeysChange, path]);

  const actualKeys = useMemo(
    () => path.slice(1).map((folder) => folder.key),
    [path],
  );

  return {
    actualKeys,
    canGoUp: path.length > 1,
    goToParent,
    node,
    openFolder,
    trail,
  };
};
