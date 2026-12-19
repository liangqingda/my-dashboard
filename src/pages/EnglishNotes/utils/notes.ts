/**
 * 英语笔记模块的纯工具函数：分列、排序、文件名展示。
 *
 * 分类键、目标知识点、笔记更新时间、下次复习都由读盘侧解析好随摘要下发
 * （见 `docs/local-english.md`），这里不再扫正文，只做展示与排序需要的换算。
 */

import { formatDateTime } from '@/utils/format';
import { newestMsIn, sortGroupsByRecency } from '@/utils/group-recency';

import type {
  NoteCategoryPlan,
  NoteColumn,
  NoteRow,
  NoteRowGroup,
  NoteSortKey,
  NoteSummary,
  NotesSort,
} from '../types';
import {
  MASTERED_GROUP_KEY,
  MASTERED_GROUP_LABEL,
  NOTES_DIR,
} from '../constants';

/**
 * 笔记在 learn-english 仓库里的相对路径，如
 * `notes/errors/errors-back-west-spacing.md`。
 *
 * 表格的「操作」列与预览弹窗 header 复制出去的就是这一串：相对于记录仓库根目录，
 * 粘进终端、编辑器或另一个 agent 都能直接定位到文件，不依赖本机绝对路径。
 */
export const getNoteRelativePath = (name: string): string =>
  `${NOTES_DIR}/${name}`;

/** 笔记的文件名（去掉目录前缀）：文件列表里只显示这一段，与标题栏最后一段对得上 */
export const getNoteFileName = (name: string): string =>
  name.slice(name.lastIndexOf('/') + 1);

/**
 * 摘要里的时间（ISO 串）转时间戳，用于列内排序与展示；
 * 「笔记更新时间」与「下次复习」同一口径。解析不出来返回 0，调用方据此不渲染时间文案。
 */
export const toNoteTimestamp = (iso: string): number => {
  const parsed = Date.parse(iso);

  return Number.isNaN(parsed) ? 0 : parsed;
};

/** 展示用的时间文案，如 2026/11/08 14:39；时间未知返回空串（不渲染成 1970 年） */
const formatNoteTime = (timestamp: number): string =>
  timestamp > 0 ? formatDateTime(timestamp) : '';

/** 把笔记路径拆成主名与扩展名，扩展名弱化展示。分类目录不参与展示。 */
export const splitNoteName = (
  name: string,
): {
  /** 主名，不含扩展名 */
  base: string;
  /** 扩展名，含点号；没有扩展名时为空串 */
  extension: string;
} => {
  const fileName = name.slice(name.lastIndexOf('/') + 1);
  const index = fileName.lastIndexOf('.');

  if (index <= 0) {
    return { base: fileName, extension: '' };
  }

  return { base: fileName.slice(0, index), extension: fileName.slice(index) };
};

/** 列标题已经写明分类，列表里去掉重复的分类前缀。 */
export const stripCategoryPrefix = (base: string, category: string): string =>
  base.startsWith(`${category}-`) ? base.slice(category.length + 1) : base;

/**
 * 列内顺序：按笔记更新时间倒序（新的在前），同一时间再按文件名升序，刷新前后都稳定。
 * 枚举一次时间戳查表比较，不在比较函数里反复解析时间串。
 */
const sortColumnNotes = (notes: NoteSummary[]): NoteSummary[] => {
  const updatedAt = new Map<string, number>();

  for (const note of notes) {
    updatedAt.set(note.name, toNoteTimestamp(note.updatedAt));
  }

  return notes.toSorted(
    (a, b) =>
      (updatedAt.get(b.name) ?? 0) - (updatedAt.get(a.name) ?? 0) ||
      a.name.localeCompare(b.name),
  );
};

/**
 * 把笔记按类分列。
 *
 * 列的顺序与标题来自 `plan`（记录仓库的分类清单），本函数不维护分类表；
 * 铺出来的列按「列里最新更新的一篇」倒序——最近动过的分类排最前，与全站默认排序同一口径；
 * 空列沉到最后但照样返回（笔记为空），由看板自己决定「这一列为空」还是「整目录为空」。
 *
 * `grouped` 打开时，归档的笔记从原分类列挪到最后一列「已归档」——
 * 归档只是「这一篇学完了」，不再挤在分类列里占位置；关掉分组就回到原分类列，
 * 靠行上的「已归档」标记区分（见 `NotesBoard/NoteItem`）。该列有笔记才出现。
 */
export const groupNotesByCategory = (
  notes: NoteSummary[],
  plan: NoteCategoryPlan,
  grouped = false,
): NoteColumn[] => {
  const byCategory = new Map<string, NoteSummary[]>();

  for (const note of notes) {
    if (!plan.isVisible(note.categoryKey)) {
      continue;
    }

    const key = grouped && note.mastered ? MASTERED_GROUP_KEY : note.categoryKey;
    const bucket = byCategory.get(key) ?? [];

    bucket[bucket.length] = note;
    byCategory.set(key, bucket);
  }

  const columns = sortGroupsByRecency(
    plan.columns.map(({ key, label }) => ({
      key,
      label,
      notes: sortColumnNotes(byCategory.get(key) ?? []),
    })),
    (column) => newestMsIn(column.notes, (note) => toNoteTimestamp(note.updatedAt)),
  );
  const mastered = byCategory.get(MASTERED_GROUP_KEY);

  if (mastered === undefined) {
    return columns;
  }

  return [
    ...columns,
    {
      key: MASTERED_GROUP_KEY,
      label: MASTERED_GROUP_LABEL,
      notes: sortColumnNotes(mastered),
    },
  ];
};

/**
 * 把笔记摊平成表格的一行一篇：只保留会在页面上展示的分类，分类中文标题、
 * 时间文案在这里一次算好，组件只管渲染，不在 cell 里重复换算。
 * 排序交给 `sortNoteRows`，摊平结果本身不带顺序含义。
 */
export const toNoteRows = (
  notes: NoteSummary[],
  plan: NoteCategoryPlan,
): NoteRow[] =>
  notes.flatMap((note) => {
    const { categoryKey } = note;

    if (!plan.isVisible(categoryKey)) {
      return [];
    }

    const updatedAt = toNoteTimestamp(note.updatedAt);
    const nextReviewAt = toNoteTimestamp(note.nextReviewAt ?? '');

    return [
      {
        note,
        categoryKey,
        categoryLabel: plan.labels.get(categoryKey) ?? categoryKey,
        topicLabel: note.topic,
        nextReviewLabel: formatNoteTime(nextReviewAt),
        nextReviewAt,
        updatedLabel: formatNoteTime(updatedAt),
        updatedAt,
      },
    ];
  });

/** 主键比较：结果已带上方向；「下次复习」没排期的行不分升降都排在最后 */
const comparePrimary = (
  a: NoteRow,
  b: NoteRow,
  sort: NotesSort,
  orderOf: (key: string) => number,
): number => {
  const factor = sort.direction === 'asc' ? 1 : -1;

  if (sort.key === 'category') {
    return (orderOf(a.categoryKey) - orderOf(b.categoryKey)) * factor;
  }

  if (sort.key === 'nextReview') {
    /* 没排期的不参与「谁先复习」的比较：它只是缺值，两个方向都该沉到最后 */
    if (a.nextReviewAt === 0 || b.nextReviewAt === 0) {
      return (a.nextReviewAt === 0 ? 1 : 0) - (b.nextReviewAt === 0 ? 1 : 0);
    }

    return (a.nextReviewAt - b.nextReviewAt) * factor;
  }

  return (a.updatedAt - b.updatedAt) * factor;
};

/**
 * 按当前排序状态给表格行排序：
 * 「更新时间」与「下次复习」按时间戳比较，「分类」按分类清单里的列顺序而不是中文拼音序，
 * 随后方向取反；「下次复习」没排期的始终排最后，
 * 主键相同时固定按更新时间倒序、再按文件名升序，保证顺序稳定。
 */
export const sortNoteRows = (
  rows: NoteRow[],
  sort: NotesSort,
  plan: NoteCategoryPlan,
): NoteRow[] => {
  /** 未在清单里的分类排在最后；不可能出现时用列数兜住 */
  const orderOf = (key: string): number =>
    plan.orders.get(key) ?? plan.columns.length;

  return rows.toSorted((a, b) => {
    const primary = comparePrimary(a, b, sort, orderOf);

    if (primary !== 0) {
      return primary;
    }

    return b.updatedAt - a.updatedAt || a.note.name.localeCompare(b.note.name);
  });
};

/**
 * 一组在当前排序列上的代表值：
 * 「更新时间」取组内最新的一篇，「下次复习」取组内最近要复习的一篇；
 * 整组都没排期 / 时间读不出返回 0，分组比较时沉到最后。
 */
const groupAggregate = (rows: NoteRow[], sortKey: NoteSortKey): number => {
  if (sortKey === 'updated') {
    return rows.reduce((max, row) => Math.max(max, row.updatedAt), 0);
  }

  if (sortKey === 'nextReview') {
    return rows.reduce((min, row) => {
      if (row.nextReviewAt === 0) {
        return min;
      }

      return min === 0 ? row.nextReviewAt : Math.min(min, row.nextReviewAt);
    }, 0);
  }

  return 0;
};

/**
 * 分组段之间的比较：跟随表头当前排序列与方向——更新时间比组内最新，
 * 下次复习比组内最近，分类按清单顺序；缺值两个方向都沉到最后。
 * 主键相同回落分类清单顺序，再按段标题排，保证同一份数据顺序稳定。
 */
const compareGroups = (
  a: NoteRowGroup,
  b: NoteRowGroup,
  sort: NotesSort,
  plan: NoteCategoryPlan,
): number => {
  if (sort.key !== 'category') {
    const factor = sort.direction === 'asc' ? 1 : -1;
    const aValue = groupAggregate(a.rows, sort.key);
    const bValue = groupAggregate(b.rows, sort.key);

    if (aValue === 0 || bValue === 0) {
      const missed = (value: number) => (value === 0 ? 1 : 0);
      const missing = missed(aValue) - missed(bValue);

      if (missing !== 0) {
        return missing;
      }
    } else if (aValue !== bValue) {
      return (aValue - bValue) * factor;
    }
  }

  const orderOf = (key: string): number =>
    plan.orders.get(key) ?? plan.columns.length;

  return orderOf(a.key) - orderOf(b.key) || a.label.localeCompare(b.label, 'zh');
};

/**
 * 表格分组显示：把已排好序的行按分类切成段，段序跟随当前表头排序——
 * 默认按组内最新更新时间倒序（最近动过的分类浮在上面），归档的笔记收成最后一段「已归档」。
 *
 * 段内不再重排：行序就是当前表头排序的结果，切段只决定「哪一段先出现」。
 * 空分类不产生段（表格里一段标题配零行没有意义）；没有行时返回空数组。
 */
export const groupNoteRows = (
  rows: NoteRow[],
  plan: NoteCategoryPlan,
  sort: NotesSort,
): NoteRowGroup[] => {
  const byGroup = new Map<string, NoteRow[]>();

  for (const row of rows) {
    const key = row.note.mastered ? MASTERED_GROUP_KEY : row.categoryKey;
    const bucket = byGroup.get(key) ?? [];

    bucket[bucket.length] = row;
    byGroup.set(key, bucket);
  }

  const groups = plan.columns
    .flatMap(({ key, label }) => {
      const bucket = byGroup.get(key);

      return bucket === undefined ? [] : [{ key, label, rows: bucket }];
    })
    .toSorted((a, b) => compareGroups(a, b, sort, plan));
  const mastered = byGroup.get(MASTERED_GROUP_KEY);

  return mastered === undefined
    ? groups
    : [
        ...groups,
        {
          key: MASTERED_GROUP_KEY,
          label: MASTERED_GROUP_LABEL,
          rows: mastered,
        },
      ];
};
