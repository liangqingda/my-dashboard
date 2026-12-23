/**
 * 网格视图的文件夹树：根 → 领域（分类）→ 目录 → … → 笔记。
 *
 * 网格和表格中，文件与同名文件夹并排。
 * `表.md` 是领域这一层的条目，`表/` 是可以点进去的文件夹，两者互不挤占。
 *
 * 每一层文件夹都按「这一层里最新一篇的更新时间」倒序，最近写过的领域 / 目录排最前
 * （与全站默认排序同一口径）；同一时刻按名称排，位置才稳定。条目保持表格当前的排序。
 * 计数是整棵子树的笔记数，文件夹瓦片上一眼看到「点进去有多少篇」。
 */

import { isoMs, newestMsIn, sortGroupsByRecency } from '@/utils/group-recency';
import type { CollectionNode } from '@/components/panels/CollectionGrid/hooks/useCollectionTrail';
import type { StudyCategory, StudyRecord } from '@/utils/study-notes';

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

const createBuilder = (): Builder => ({ entries: [], folders: new Map() });

/** 一个文件夹最新的时间：自己的笔记与所有子目录一起比，父层才排得准 */
const recencyOf = (node: StudyNode): number => {
  let newest = newestMsIn(node.entries, (record) => isoMs(record.updatedAt));

  for (const child of node.folders) {
    newest = Math.max(newest, recencyOf(child));
  }

  return newest;
};

/** 中间层 → 只读节点：子文件夹按组内最新更新时间倒序（同刻按名称），计数自底向上回填 */
const toNode = (builder: Builder, key: string, label: string): StudyNode => {
  const folders = sortGroupsByRecency(
    [...builder.folders.entries()]
      .map(([name, child]) => toNode(child, `${key}/${name}`, name))
      .toSorted((left, right) =>
        left.label.localeCompare(right.label, 'zh-Hans-CN'),
      ),
    recencyOf,
  );

  return {
    count:
      builder.entries.length +
      folders.reduce((total, folder) => total + folder.count, 0),
    entries: builder.entries,
    folders,
    key,
    label,
  };
};

export const buildStudyGridTree = (
  records: StudyRecord[],
  categories: StudyCategory[],
): StudyNode => {
  const labels = new Map(
    categories.map((category) => [category.key, category.label]),
  );
  const roots = new Map<string, { builder: Builder; label: string }>();
  const rootEntries = records.filter(
    (record) => record.category === '' && record.path.split('/').length === 2,
  );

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

  /* 候选顺序：清单内的分类在前、清单外的补后面并按标题排；真正铺出来的先后再按时间排 */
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

  const categoryNodes = [...declaredOrder, ...extraOrder].flatMap((key) => {
    const root = roots.get(key);

    return root === undefined
      ? []
      : [toNode(root.builder, `category:${key}`, root.label)];
  });

  return {
    count: records.length,
    entries: rootEntries,
    folders: sortGroupsByRecency(categoryNodes, recencyOf),
    key: 'root',
    label: '全部',
  };
};
