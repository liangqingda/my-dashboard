/**
 * 学习笔记页的纯函数：排序、关键词匹配与日期展示。
 *
 * 与方案页的 `utils/notes.ts` 不共用：那边排「学习顺序 / 更新时间」并按分类切段，
 * 这边只按文件时间与标题排一行一篇，规则不同，别把两份合成一份再到处判断。
 */

import { formatDateTime } from '@/utils/format';
import type { StudyRecord } from '@/utils/study-notes';

import type { StudyListSort, StudySort } from '../types';

/** 目录篇：拆分模式下的母篇（`study/<领域>/<主题>/目录.md`），H1 形如「表 · 目录」 */
export const isDirectoryNote = (record: StudyRecord): boolean =>
  record.path.endsWith('/目录.md') || record.title.trimEnd().endsWith('· 目录');

/** 目录篇的徽标文案：与网格 / 表格同一套判定 */
export const DIRECTORY_TAG_LABEL = '目录';

/** 目录篇的段键：网格 / 表格分组与「目录」段置顶口径共用 */
export const DIRECTORY_GROUP_KEY = 'directory';

/** 一条笔记的类型段：网格的条目类型段与表格分组同一套（「目录 / 笔记」） */
export const recordTag = (record: StudyRecord): { key: string; label: string } =>
  isDirectoryNote(record)
    ? { key: DIRECTORY_GROUP_KEY, label: DIRECTORY_TAG_LABEL }
    : { key: 'note', label: '笔记' };

/** 时间串（ISO 8601）的毫秒值；缺失或解析不出来返回 null（排序里沉到最后） */
const timeMs = (iso: string): number | null => {
  if (iso === '') {
    return null;
  }

  const parsed = Date.parse(iso);

  return Number.isNaN(parsed) ? null : parsed;
};

/** 表格里的更新时间：解析不出来就给空串，由表格换成占位符 */
export const updatedAtLabel = (iso: string): string => {
  const ms = timeMs(iso);

  return ms === null ? '' : formatDateTime(ms);
};

/** 排序：缺值两个方向都沉到最后；主键相同按路径升序，保证顺序稳定 */
export const sortRecords = (
  records: StudyRecord[],
  sort: StudySort,
): StudyRecord[] => {
  /*
   * 「目录顺序」不在这一层排：层里的先后由网格树按目录篇的链接顺序重排，
   * 这里只给一份「未列到的条目」的底序——最近更新的在前，与全站默认同一口径。
   */
  const direction = sort.key === 'directory' || sort.direction === 'desc' ? -1 : 1;

  return records.toSorted((left, right) => {
    if (sort.key === 'title') {
      const compared = left.title.localeCompare(right.title, 'zh-Hans-CN');

      return compared === 0
        ? left.path.localeCompare(right.path)
        : compared * direction;
    }

    const leftMs = timeMs(left.updatedAt);
    const rightMs = timeMs(right.updatedAt);

    if (leftMs === null || rightMs === null) {
      if (leftMs === rightMs) {
        return left.path.localeCompare(right.path);
      }

      return leftMs === null ? 1 : -1;
    }

    return leftMs === rightMs
      ? left.path.localeCompare(right.path)
      : (leftMs - rightMs) * direction;
  });
};

/** 关键词匹配：标题与路径都算，空串不筛 */
export const matchesKeyword = (record: StudyRecord, keyword: string): boolean => {
  const needle = keyword.trim().toLowerCase();

  if (needle === '') {
    return true;
  }

  return (
    record.title.toLowerCase().includes(needle) ||
    record.path.toLowerCase().includes(needle)
  );
};

/**
 * 列表顺序 → 表头排序状态：表头的两列读自己那一档方向；
 * 「目录顺序」落到 `directory` 键上，两列都不高亮（顺序由目录篇的链接给，不属于任何一列）。
 */
export const sortStateOf = (listSort: StudyListSort): StudySort => {
  switch (listSort) {
    case 'title-asc':
      return { direction: 'asc', key: 'title' };
    case 'title-desc':
      return { direction: 'desc', key: 'title' };
    case 'updated-asc':
      return { direction: 'asc', key: 'updated' };
    case 'updated-desc':
      return { direction: 'desc', key: 'updated' };
    case 'directory':
      return { direction: 'asc', key: 'directory' };
  }
};

/**
 * 点一次列标题之后的列表顺序：同一列上再点反转方向，换列时用这一列的自然默认方向
 * （标题按拼音升序、更新时间新的在前）；从「目录顺序」点过来也落回该列的默认方向。
 */
export const nextListSort = (
  current: StudyListSort,
  key: 'title' | 'updated',
): StudyListSort => {
  if (key === 'title') {
    return current === 'title-asc' ? 'title-desc' : 'title-asc';
  }

  return current === 'updated-desc' ? 'updated-asc' : 'updated-desc';
};
