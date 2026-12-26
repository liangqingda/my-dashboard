/**
 * 学习笔记页的纯函数：排序、关键词匹配与日期展示。
 *
 * 与方案页的 `utils/notes.ts` 不共用：那边排「学习顺序 / 更新时间」并按分类切段，
 * 这边只有一份「更新时间新的在前」的底序（目录顺序由网格树在这一层之上重排），
 * 规则不同，别把两份合成一份再到处判断。
 */

import { formatDateTime } from '@/utils/format';
import type { StudyRecord } from '@/utils/study-notes';

/** 目录篇：拆分模式下的母篇（`study/<领域>/<主题>/目录.md`），H1 形如「表 · 目录」 */
export const isDirectoryNote = (record: StudyRecord): boolean =>
  record.path.endsWith('/目录.md') || record.title.trimEnd().endsWith('· 目录');

/**
 * 一篇笔记所在文件夹的路径键（去掉文件名）：`study/database/主题/实体.md` → `study/database/主题`。
 * 后备窗拿不到页面当时的下钻层级，按这份目录键把翻篇 / 文件列表收窄到同一文件夹，
 * 与页面弹窗「只在当前文件夹内翻篇」同一口径。
 */
export const recordFolderKey = (record: StudyRecord): string =>
  record.path.split('/').slice(0, -1).join('/');

/** 目录篇的徽标文案：与网格 / 表格同一套判定 */
export const DIRECTORY_TAG_LABEL = '目录';

/**
 * 目录篇恒排在一层笔记的第一位：分组只有「文件夹 / Markdown」两段，
 * 目录篇作为这一层的入口，落在 Markdown 段最上面；其余笔记保持传入顺序。
 */
export const directoriesFirst = (records: StudyRecord[]): StudyRecord[] => [
  ...records.filter(isDirectoryNote),
  ...records.filter((record) => !isDirectoryNote(record)),
];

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

/**
 * 列表的底序：更新时间新的在前，缺时间的沉到最后；时间相同按路径升序，保证顺序稳定。
 * 「目录顺序」也只在这一层之上重排（见 `utils/grid.ts`），没列到的条目就落回这份底序。
 */
export const sortByUpdatedDesc = (records: StudyRecord[]): StudyRecord[] =>
  records.toSorted((left, right) => {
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
      : rightMs - leftMs;
  });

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
