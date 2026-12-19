/**
 * 网格视图的文件夹树：根 → 领域（分类）→ 目录 → … → 笔记。
 *
 * 与分组切段（`utils/groups.ts`）不是一套：那边把 `study/database/表.md` 并进同名子段，
 * 让「表」这一级的索引笔记留在段头旁边；这里像访达一样「文件与同名文件夹并排」——
 * `表.md` 是领域这一层的条目，`表/` 是可以点进去的文件夹，两者互不挤占。
 *
 * 目录顺序按名称排（与分组切段的段序同一口径），条目保持表格当前的排序；
 * 计数是整棵子树的笔记数，文件夹瓦片上一眼看到「点进去有多少篇」。
 */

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

/** 中间层 → 只读节点：子文件夹按名称排，计数自底向上回填 */
const toNode = (builder: Builder, key: string, label: string): StudyNode => {
  const folders = [...builder.folders.entries()]
    .map(([name, child]) => toNode(child, `${key}/${name}`, name))
    .toSorted((left, right) =>
      left.label.localeCompare(right.label, 'zh-Hans-CN'),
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

  for (const record of records) {
    const categoryKey = record.category;
    const root = roots.get(categoryKey) ?? {
      builder: createBuilder(),
      label:
        labels.get(categoryKey) ??
        (categoryKey === ''
          ? UNCATEGORIZED_LABEL
          : record.categoryLabel || categoryKey),
    };

    roots.set(categoryKey, root);

    /* `study/<分类>/…/<文件>.md`：分类以下的每一段目录各成一层文件夹 */
    let { builder } = root;

    for (const dir of record.path.split('/').slice(2, -1)) {
      const child = builder.folders.get(dir) ?? createBuilder();

      builder.folders.set(dir, child);
      builder = child;
    }

    builder.entries = [...builder.entries, record];
  }

  /* 分类顺序跟索引清单；清单外的分类排在后面，彼此按分类标题排 */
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

  return {
    count: records.length,
    entries: [],
    folders: [...declaredOrder, ...extraOrder].flatMap((key) => {
      const root = roots.get(key);

      return root === undefined
        ? []
        : [toNode(root.builder, `category:${key}`, root.label)];
    }),
    key: 'root',
    label: '全部',
  };
};
