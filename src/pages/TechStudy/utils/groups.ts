/**
 * 学习笔记的分组切段：按分类（可再按目录层级往下分）或按更新时间（月）。
 *
 * 与「技术方案」页的 `groupByCategory` 不共用：那边只把行按分类切一层、段序跟索引清单；
 * 这里还要读 `study/<分类>/<目录>/…` 的嵌套层级、按文件时间分月，段键与段序的规则都不同，
 * 合成一份就得到处判断「现在是哪种分组」。
 */

import type { StudyCategory, StudyRecord } from '@/utils/study-notes';

import type { StudyGroup, StudyGroupOptions } from '../types';

/** 目录树根：`study/` 下的第一段是分类，再往下才是层级 */
const STUDY_DIR = 'study';

/** 没有分类键的记录收成一段时的段标题 */
export const UNCATEGORIZED_GROUP_LABEL = '未分类';

/** 读不出更新时间时收成一段，排在月份之后 */
export const UNKNOWN_TIME_GROUP_LABEL = '时间未知';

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

/** 时间串（ISO 8601）落在哪个月：`2026-12`；缺失或解析不出来返回空串 */
const monthKeyOf = (iso: string): string => {
  const ms = Date.parse(iso);

  if (Number.isNaN(ms)) {
    return '';
  }

  const date = new Date(ms);
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return `${date.getFullYear()}-${month}`;
};

/** 月份键的段标题：`2026-12` → 「2026年12月」 */
const monthLabelOf = (key: string): string => {
  const [year, month] = key.split('-');

  return `${year}年${Number.parseInt(month, 10)}月`;
};

/** 按更新时间分月：段序新的在前，读不出时间的收成最后一段 */
const groupByMonth = (records: StudyRecord[]): StudyGroup[] => {
  const buckets = new Map<string, StudyRecord[]>();

  for (const record of records) {
    const key = monthKeyOf(record.updatedAt);
    const bucket = buckets.get(key) ?? [];

    bucket[bucket.length] = record;
    buckets.set(key, bucket);
  }

  const keys = [...buckets.keys()].toSorted((left, right) => {
    // 空键是「读不出时间」：两个方向都沉到最后
    if (left === '' || right === '') {
      return (left === '' ? 1 : 0) - (right === '' ? 1 : 0);
    }

    return right.localeCompare(left);
  });

  return keys.map((key) => {
    const rows = buckets.get(key) ?? [];

    return {
      count: rows.length,
      depth: 0,
      key,
      label: key === '' ? UNKNOWN_TIME_GROUP_LABEL : monthLabelOf(key),
      parents: [],
      rows,
    };
  });
};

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

/** 平铺的分类段：整类一篇不细分，行序沿用传入顺序 */
const flatCategoryGroup = (
  category: string,
  label: string,
  rows: StudyRecord[],
): StudyGroup => ({
  count: rows.length,
  depth: 0,
  key: categoryKeyOf(category),
  label,
  parents: [],
  rows,
});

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
 * 按目录层级细分的分类段：`study/database/` 下每个目录各成一段。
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
 * 分组切段：按分类（可选目录层级细分）或按更新时间分月。
 *
 * - 分类段序跟索引里的分类清单，清单外的分类排在后面、彼此按段标题排；
 * - 目录细分段：本段的直属行先铺，子段按标题排、每深一层 `depth` 加一；
 * - 月份段：新的月份在前，读不出时间的收成最后一段；
 * - 段内不再重排，行序就是表格当前的排序结果。
 */
export const buildStudyGroups = (
  records: StudyRecord[],
  categories: StudyCategory[],
  options: StudyGroupOptions,
): StudyGroup[] => {
  if (options.basis === 'updated') {
    return groupByMonth(records);
  }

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

  const orderedKeys = [
    ...categories
      .map((item) => item.key)
      .filter((key) => buckets.has(key)),
    ...extraKeys,
  ];

  return orderedKeys.flatMap((key) => {
    const rows = buckets.get(key) ?? [];
    const label = categoryLabelOf(labels, key, rows);

    return options.nested
      ? nestedCategoryGroups(key, label, rows)
      : [flatCategoryGroup(key, label, rows)];
  });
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
