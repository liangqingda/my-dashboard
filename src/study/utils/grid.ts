/**
 * 网格视图的文件夹树：根 → 领域（分类）→ 目录 → … → 笔记。
 *
 * 网格和表格中，文件与同名文件夹并排。
 * `表.md` 是领域这一层的条目，`表/` 是可以点进去的文件夹，两者互不挤占。
 *
 * 两种层内顺序：
 * - 默认（`ordered` 关闭）：每一层文件夹都按「这一层里最新一篇的更新时间」倒序，最近写过的领域 / 目录
 *   排最前（与全站默认排序同一口径）；同一时刻按名称排，位置才稳定。条目保持表格当前的排序。
 * - 目录顺序（`ordered` 打开）：文件夹与条目都按这一层 `目录.md` 里的链接先后排，
 *   目录篇没列到的文件夹回落更新时间倒序、没列到的条目沿用传入顺序。
 *   根层的子项是领域，链接里写的是目录名（`study/database/...`），所以根层按分类键对名次。
 *
 * 计数是整棵子树的笔记数，文件夹瓦片上一眼看到「点进去有多少篇」。
 */

import { isoMs, newestMsIn, sortGroupsByRecency } from '@/utils/group-recency';
import type { CollectionNode } from '@/components/panels/CollectionGrid/hooks/useCollectionTrail';
import type { StudyCategory, StudyRecord } from '@/utils/study-notes';

import { directoriesFirst } from './study';

/** 没有分类的笔记收在一起时的文件夹名（笔记直接放在 `study/` 下） */
const UNCATEGORIZED_LABEL = '未分类';

/** 学习笔记的网格节点：条目就是记录本身 */
type StudyNode = CollectionNode<StudyRecord>;

/**
 * 建树用的中间层：先按目录把记录挂上去，最后一次性转成只读节点。
 * 直接往节点上追加会留下半成品对象（数组长度、计数都在变），这里分开更不容易错。
 */
type Builder = {
  entries: StudyRecord[];
  folders: Map<string, Builder>;
};

/** 建树选项：目录篇的顺序表，以及是否按它排 */
export type StudyGridOptions = {
  /** 索引里的 `orders`：层路径（`study/database`）→ 这一层目录篇列出的子项先后 */
  orders?: Readonly<Record<string, readonly string[]>>;
  /** 按目录篇的链接顺序排（网格与表格同一口径） */
  ordered?: boolean;
};

const createBuilder = (): Builder => ({ entries: [], folders: new Map() });

/** 一个文件夹最新的时间：自己的笔记与所有子目录一起比，父层才排得准 */
const recencyOf = (node: StudyNode): number => {
  let newest = newestMsIn(node.entries, (record) => isoMs(record.updatedAt));

  for (const child of node.folders) {
    newest = Math.max(newest, recencyOf(child));
  }

  return newest;
};

/** 这一层的名次表：子项名 → 目录篇里的先后；这一层没有目录篇就是空表 */
const rankMapOf = (
  orders: StudyGridOptions['orders'],
  dir: string,
): ReadonlyMap<string, number> =>
  new Map((orders?.[dir] ?? []).map((name, index) => [name, index]));

/**
 * 按名次把一组子项分成两拨：列到的按先后排好，没列到的原样留给调用方兜底。
 * 名次表为空时每个子项都算「没列到」，整份走兜底，等于没开目录顺序。
 */
const splitByRank = <Item>(
  items: readonly Item[],
  rankOf: (item: Item) => number | undefined,
): { listed: Item[]; rest: Item[] } => ({
  listed: items
    .filter((item) => rankOf(item) !== undefined)
    .toSorted((left, right) => (rankOf(left) ?? 0) - (rankOf(right) ?? 0)),
  rest: items.filter((item) => rankOf(item) === undefined),
});

/** 一组子项按目录篇的名次排：列到的在前，没列到的交给 `restOf`（仍是原来的落位口径） */
const sortByRank = <Item>(
  items: readonly Item[],
  rankOf: (item: Item) => number | undefined,
  restOf: (items: readonly Item[]) => Item[],
): Item[] => {
  const { listed, rest } = splitByRank(items, rankOf);

  return [...listed, ...restOf(rest)];
};

/**
 * 一条笔记在目录篇里的名次：条目都是这一层的直接子项，对的是文件名；
 * 目录篇写 `表.md` 与 `表` 两种写法都认（剥掉扩展名再对一次）。
 */
const rankOfEntryName = (
  rank: ReadonlyMap<string, number>,
  name: string,
): number | undefined =>
  rank.get(name) ?? rank.get(name.replace(/\.md$/u, ''));

/** 中间层 → 只读节点：子文件夹与条目按 `ordered` 选一档顺序，计数自底向上回填 */
const toNode = (
  builder: Builder,
  key: string,
  label: string,
  dir: string,
  options: Required<StudyGridOptions>,
): StudyNode => {
  const { ordered, orders } = options;
  const rank = ordered ? rankMapOf(orders, dir) : new Map<string, number>();

  const folders = sortByRank(
    [...builder.folders.keys()]
      .toSorted((left, right) => left.localeCompare(right, 'zh-Hans-CN'))
      .map((name) =>
        toNode(
          builder.folders.get(name) ?? createBuilder(),
          `${key}/${name}`,
          name,
          dir === '' ? name : `${dir}/${name}`,
          options,
        ),
      ),
    (node) => rank.get(node.label),
    (rest) => sortGroupsByRecency(rest, recencyOf),
  );

  /* 目录顺序只挪列到的条目，没列到的沿用传入顺序（表格当前的排序）；目录篇再怎么排都留在第一位 */
  const entries = directoriesFirst(
    ordered
      ? sortByRank(
          builder.entries,
          (record) => rankOfEntryName(rank, record.path.split('/').at(-1) ?? ''),
          (rest) => [...rest],
        )
      : builder.entries,
  );

  return {
    count: entries.length + folders.reduce((total, folder) => total + folder.count, 0),
    entries,
    folders,
    key,
    label,
  };
};

export const buildStudyGridTree = (
  records: StudyRecord[],
  categories: StudyCategory[],
  options: StudyGridOptions = {},
): StudyNode => {
  const { ordered = false, orders = {} } = options;
  const labels = new Map(
    categories.map((category) => [category.key, category.label]),
  );
  const roots = new Map<string, { builder: Builder; label: string }>();
  const rootEntries = records.filter(
    (record) => record.category === '' && record.path.split('/').length === 2,
  );
  /* 仓库内的笔记根（`study` / `grammar`）：目录篇的键也是相对仓库根的层路径 */
  const rootDir = records[0]?.path.split('/')[0] ?? '';

  for (const record of records) {
    const categoryKey = record.category;

    if (rootEntries.includes(record)) {
      continue;
    }

    const root = roots.get(categoryKey) ?? {
      builder: createBuilder(),
      label:
        labels.get(categoryKey) ??
        (categoryKey === ''
          ? UNCATEGORIZED_LABEL
          : record.categoryLabel || categoryKey),
    };

    roots.set(categoryKey, root);

    /* `<根目录>/<分类>/…/<文件>.md`：分类以下的每一段目录各成一层文件夹 */
    let { builder } = root;

    for (const dir of record.path.split('/').slice(2, -1)) {
      const child = builder.folders.get(dir) ?? createBuilder();

      builder.folders.set(dir, child);
      builder = child;
    }

    builder.entries = [...builder.entries, record];
  }

  /* 候选顺序：清单内的分类在前、清单外的补后面并按标题排；真正铺出来的先后再按层内口径排 */
  const declaredOrder = categories
    .map((category) => category.key)
    .filter((key) => roots.has(key));
  const extraOrder = [...roots.keys()]
    .filter((key) => !labels.has(key))
    .toSorted((left, right) =>
      (roots.get(left)?.label ?? left).localeCompare(
        roots.get(right)?.label ?? right,
        'zh-Hans-CN',
      ),
    );

  const categoryNodes = new Map<string, StudyNode>(
    [...declaredOrder, ...extraOrder].flatMap((key) => {
      const root = roots.get(key);

      return root === undefined
        ? []
        : [
            [
              key,
              toNode(
                root.builder,
                `category:${key}`,
                root.label,
                rootDir === '' ? key : `${rootDir}/${key}`,
                { ordered, orders },
              ),
            ] as const,
          ];
    }),
  );

  /*
   * 根层比的是目录名（`study/database`），落进文件夹的却是中文领域名，所以按分类键对名次：
   * 目录篇列到的按链接先后在前，没列到的仍按整棵子树的最新更新时间倒序。
   */
  const rootRank = ordered ? rankMapOf(orders, rootDir) : new Map<string, number>();
  const rootSplit = splitByRank([...categoryNodes.keys()], (key) =>
    rootRank.get(key),
  );
  /** 分类键 → 节点：键一定来自 `categoryNodes`，取不到就是不铺这一格 */
  const nodesOf = (keys: readonly string[]): StudyNode[] =>
    keys.flatMap((key) => {
      const node = categoryNodes.get(key);

      return node === undefined ? [] : [node];
    });

  /* 根层的条目（`study/xxx.md`）与文件夹同一口径：目录篇列到的按先后，没列到的沿用传入顺序 */
  const entries = directoriesFirst(
    ordered
      ? sortByRank(
          rootEntries,
          (record) => rankOfEntryName(rootRank, record.path.split('/').at(-1) ?? ''),
          (rest) => [...rest],
        )
      : rootEntries,
  );

  return {
    count: records.length,
    entries,
    folders: [
      ...nodesOf(rootSplit.listed),
      ...sortGroupsByRecency(nodesOf(rootSplit.rest), recencyOf),
    ],
    key: 'root',
    label: '全部',
  };
};
