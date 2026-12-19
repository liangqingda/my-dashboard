/**
 * 学习笔记的分组切段：一级段按分类，往下按 `study/<分类>/<目录>/…` 的层级逐层分段。
 *
 * 与「技术方案」页的 `groupByCategory` 不共用：那边只把行按分类切一层、段按组内最新时间倒序；
 * 这里还要读目录层级、把同名笔记并进同名子段，段键与段序的规则都不同，
 * 合成一份就得到处判断「现在是哪种分组」。
 */

import { isoMs, newestMsIn, sortGroupsByRecency } from '@/utils/group-recency';
import type { StudyCategory, StudyRecord } from '@/utils/study-notes';

import type { StudyGroup } from '../types';

/** 目录树根：`study/` 下的第一段是分类，再往下才是层级 */
const STUDY_DIR = 'study';

/** 没有分类键的记录收成一段时的段标题 */
const UNCATEGORIZED_GROUP_LABEL = '未分类';

/** 目录树的一层：段键、标题、层级、直属的行与子段 */
type GroupNode = {
  key: string;
  label: string;
  depth: number;
  rows: StudyRecord[];
  children: Map<string, GroupNode>;
};

/** `study/<分类>` 的段键：分类键为空（笔记直接放在 `study/` 下）时整段退成空串 */
const categoryKeyOf = (category: string): string =>
  category === '' ? '' : `${STUDY_DIR}/${category}`;

/** 这批记录涉及的所有目录（含每个文件所在目录，不含文件名） */
const collectDirs = (records: StudyRecord[]): Set<string> =>
  new Set(
    records.flatMap((record) => {
      const segments = record.path.split('/');

      // `study/<分类>/…/<文件>.md`：从 `study` 一直取到文件所在目录
      return segments
        .slice(0, -1)
        .map((_, index) => segments.slice(0, index + 1).join('/'));
    }),
  );

/** 段头标题：分类用索引里的中文名；清单没声明时优先用记录自带的分类名，再退回键名 */
const categoryLabelOf = (
  labels: Map<string, string>,
  key: string,
  rows: StudyRecord[],
): string => {
  const declared = labels.get(key);

  if (declared !== undefined) {
    return declared;
  }

  return key === '' ? UNCATEGORIZED_GROUP_LABEL : (rows[0]?.categoryLabel || key);
};

/** 子树里的条数：本段的直属行 + 所有子段 */
const countOf = (node: GroupNode): number => {
  let total = node.rows.length;

  for (const child of node.children.values()) {
    total += countOf(child);
  }

  return total;
};

/** 把一棵树按「本段在前、子段按标题排」铺成段序列，子段带上祖先键 */
const flattenNodes = (node: GroupNode, parents: string[]): StudyGroup[] => {
  const self: StudyGroup = {
    count: countOf(node),
    depth: node.depth,
    key: node.key,
    label: node.label,
    parents,
    rows: node.rows,
  };
  const children = [...node.children.values()]
    .toSorted((left, right) => left.label.localeCompare(right.label, 'zh-Hans-CN'))
    .flatMap((child) => flattenNodes(child, [...parents, node.key]));

  return [self, ...children];
};

/**
 * 一个分类的段：`study/database/` 下每个目录各成一段。
 *
 * 目录里有一篇同名笔记（`study/database/表.md` 与 `study/database/表/`）时，
 * 这篇笔记并进同名子段——它通常就是这一级的索引，放在段外会被子段挤散。
 */
const nestedCategoryGroups = (
  category: string,
  label: string,
  rows: StudyRecord[],
): StudyGroup[] => {
  const dirs = collectDirs(rows);
  const root: GroupNode = {
    children: new Map(),
    depth: 0,
    key: categoryKeyOf(category),
    label,
    rows: [],
  };

  for (const record of rows) {
    const segments = record.path.split('/');
    const fileName = (segments[segments.length - 1] ?? '').replace(/\.md$/u, '');
    const recordDir = segments.slice(0, -1).join('/');
    const siblingDir = `${recordDir}/${fileName}`;
    const nodeDir = dirs.has(siblingDir) ? siblingDir : recordDir;
    // 段键从 `study/<分类>` 起算，再往下的每一段目录各成一层
    const segmentsBelowRoot = nodeDir.split('/').slice(2);

    let node = root;

    for (const segment of segmentsBelowRoot) {
      const key = `${node.key}/${segment}`;
      const child = node.children.get(key) ?? {
        children: new Map(),
        depth: node.depth + 1,
        key,
        label: segment,
        rows: [],
      };

      node.children.set(key, child);
      node = child;
    }

    node.rows[node.rows.length] = record;
  }

  return flattenNodes(root, []);
};

/**
 * 分组切段。
 *
 * - 一级分类段按「分类里最新一条的更新时间」倒序，最近写过的分类排最前，与全站默认排序同一口径；
 *   时间相同保持清单顺序，清单外的分类彼此按段标题排；
 * - 每个分类内部再按目录层级往下分：本段的直属行先铺，子段按标题排、每深一层 `depth` 加一
 *   （目录是导航层级，不参与时间排序）；
 * - 段内不再重排，行序就是表格当前的排序结果。
 */
export const buildStudyGroups = (
  records: StudyRecord[],
  categories: StudyCategory[],
): StudyGroup[] => {
  const labels = new Map(categories.map((item) => [item.key, item.label]));
  const buckets = new Map<string, StudyRecord[]>();

  for (const record of records) {
    const bucket = buckets.get(record.category) ?? [];

    bucket[bucket.length] = record;
    buckets.set(record.category, bucket);
  }

  const extraKeys = [...buckets.keys()]
    .filter((key) => !labels.has(key))
    .toSorted((left, right) =>
      categoryLabelOf(labels, left, buckets.get(left) ?? []).localeCompare(
        categoryLabelOf(labels, right, buckets.get(right) ?? []),
        'zh-Hans-CN',
      ),
    );

  const orderedKeys = sortGroupsByRecency(
    [
      ...categories
        .map((item) => item.key)
        .filter((key) => buckets.has(key)),
      ...extraKeys,
    ],
    (key) => newestMsIn(buckets.get(key) ?? [], (record) => isoMs(record.updatedAt)),
  );

  return orderedKeys.flatMap((key) =>
    nestedCategoryGroups(
      key,
      categoryLabelOf(labels, key, buckets.get(key) ?? []),
      buckets.get(key) ?? [],
    ),
  );
};

/** 收起任意一层祖先，这一整段（含子段）都不铺 */
export const visibleStudyGroups = (
  groups: StudyGroup[],
  collapsedGroups: ReadonlySet<string>,
): StudyGroup[] =>
  groups.filter(
    (group) => !group.parents.some((parent) => collapsedGroups.has(parent)),
  );

/**
 * 屏幕上真正铺出来的行：不分组就是全部行；分组时收起祖先与自身都不算。
 * 翻篇、预览列表与计数读这一份，才点得到看得见的条目。
 */
export const visibleStudyRows = (
  rows: StudyRecord[],
  groups: StudyGroup[] | null,
  collapsedGroups: ReadonlySet<string>,
): StudyRecord[] => {
  if (groups === null) {
    return rows;
  }

  return visibleStudyGroups(groups, collapsedGroups)
    .filter((group) => !collapsedGroups.has(group.key))
    .flatMap((group) => group.rows);
};
