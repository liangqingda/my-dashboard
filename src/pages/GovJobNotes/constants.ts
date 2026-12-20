/**
 * 公考页的常量。
 *
 * 分类的键、中文标题、图标与列顺序**不在这里定义**：唯一来源是数据仓库的
 * `notes/categories.json`，由中间件随快照一起下发（见 `docs/local-gov-job.md`）。
 */

import type { SortDirection } from '@/hooks/useTableSort';
import { createChoiceCodec } from '@/utils/local-storage';
import type { StoredCodec } from '@/utils/local-storage';
import { scopedStorageKey } from '@/utils/page-storage';

import type { GovJobDue, GovJobSort, GovJobSortKey } from './types';

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 表格默认排序：按更新时间倒序，最近改过的在最上面 */
export const DEFAULT_SORT: GovJobSort = {
  direction: 'desc',
  key: 'updated',
};

/** 各列的自然默认方向：分类按清单顺序读、下次复习最近的在前、更新时间新的在前 */
export const SORT_DEFAULTS: Record<GovJobSortKey, SortDirection> = {
  category: 'asc',
  nextReview: 'asc',
  updated: 'desc',
};

/**
 * 这一页在 localStorage 里的页面标识：对应路由 `/gov-job/notes`
 * （拼法见 `@/utils/page-storage`）。
 */
export const NOTES_STORAGE_SCOPE = 'gov-job-notes';

/** 展示形式（分列看板 / 表格 / 文件夹网格）的存储键 */
export const VIEW_MODE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'view-mode',
);

/**
 * 可切的展示形式：看板（默认，按科目分列）、表格平铺、文件夹网格。
 * 网格与另外三个笔记页同一套（根 → 分类 → 条目），第一项是没切过时的默认值。
 */
export const VIEW_MODES = ['board', 'table', 'grid'] as const;

/** 这一页可切的展示形式 */
export type GovJobViewMode = (typeof VIEW_MODES)[number];

/**
 * 网格是否按条目类型分组成段（知识点 / 错题 / 练习记录）：在列表设置里切。
 * 只有网格有分段这回事——看板本来就按科目分列、表格平铺带类型列，所以这一档默认开启。
 */
export const GROUPED_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'grouped',
);

/** 筛选面板的存储键：关键词、分类、复习状态分三个键存 */
export const FILTER_KEYWORD_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'filter-keyword',
);

export const FILTER_CATEGORY_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'filter-category',
);

export const FILTER_DUE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'filter-due',
);

/** 预览筛选：不按小节筛时的范围值 */
export const PREVIEW_ALL_SCOPE = 'all';

/**
 * 预览筛选：只看错题的范围值。
 *
 * 与英语笔记同一套判定：练习记录里 `### n. …` 题目块下 `**判定**` 不是 ✅ 的算错题
 * （❌ / ⚠️ 都算，没写判定不算）；错题文件本身整篇都是错题，不受这一档影响。
 */
export const PREVIEW_WRONG_SCOPE = 'wrong';

/**
 * 预览筛选：只看练习历史的范围值。
 *
 * 练习记录文首的「练习历史」是各轮链接的索引；这一档只留它（连同文档标题），
 * 不铺开任何一轮的得分表与题目。
 */
export const PREVIEW_HISTORY_SCOPE = 'history';

/** 预览正文筛选的存储键：范围（小节标题）与关键词分两个键存 */
export const PREVIEW_SCOPE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'preview-scope',
);

export const PREVIEW_KEYWORD_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'preview-keyword',
);

/** 字符串数组的编解码：存 JSON 数组，逐项校验、去重；没写过或写坏了回落空数组 */
export const STRING_LIST_CODEC: StoredCodec<string[]> = {
  decode: (raw) => {
    if (raw === null) {
      return [];
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }

    if (!Array.isArray(parsed)) {
      return [];
    }

    return [
      ...new Set(
        parsed.filter((item): item is string => typeof item === 'string'),
      ),
    ];
  },
  encode: (value) => JSON.stringify(value),
};

/** 复习状态的编解码：只认五档，写坏的存储值回落「全部」 */
export const DUE_CODEC = createChoiceCodec<GovJobDue>(
  ['all', 'overdue', 'today', 'week', 'unscheduled'],
  'all',
);

/** 原样存字符串的编解码：没写过就是空串（关键词用它） */
export const TEXT_CODEC: StoredCodec<string> = {
  decode: (raw) => raw ?? '',
  encode: (value) => value,
};

/**
 * 预览范围的编解码：存小节标题原文（可能是中文、数字、emoji）。
 * 没写过或写坏（空串）回落「全部」；不在这里校验标题是否仍存在于当前文档——
 * 换一篇没有该小节的笔记时按「全部」展示但保留存储值，切回去还能自动还原。
 */
export const PREVIEW_SCOPE_CODEC: StoredCodec<string> = {
  decode: (raw) => (raw === null || raw === '' ? PREVIEW_ALL_SCOPE : raw),
  encode: (value) => value,
};

/** 复习状态下拉的五档：顺序即展示顺序 */
export const DUE_OPTIONS: { value: GovJobDue; label: string }[] = [
  { label: '全部复习状态', value: 'all' },
  { label: '已过期', value: 'overdue' },
  { label: '今天到期', value: 'today' },
  { label: '7 天内到期', value: 'week' },
  { label: '未排期', value: 'unscheduled' },
];

/** 下拉里只放档名 */
export const DUE_SELECT_DATA = DUE_OPTIONS.map(({ label, value }) => ({
  label,
  value,
}));

/**
 * 正文缓存的范围：最多留这么多篇、最久认这么久。
 * 命中缓存就不再重取，TTL 是正文唯一的时间兜底（过期按「没缓存」重取）。
 */
export const NOTE_CACHE_LIMIT = 20;

export const NOTE_CACHE_TTL_MS = 10 * 60 * 1000;
