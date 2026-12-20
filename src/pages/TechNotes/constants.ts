/**
 * 技术笔记模块的常量。
 * 分类的键、中文标题不在这里：唯一来源是 learn-tech 的索引，由中间件随数据下发。
 */

import type { SortDirection } from '@/hooks/useTableSort';
import { createChoiceCodec, type StoredCodec } from '@/utils/local-storage';
import { scopedStorageKey } from '@/utils/page-storage';

import type { NotesTimeRange, TechSort, TechSortKey } from './types';

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 表格默认排序：最近更新新的在前——与全站列表口径一致；「学习顺序」仍可点表头切过去 */
export const DEFAULT_TECH_SORT: TechSort = {
  direction: 'desc',
  key: 'updated',
};

/** 各列的自然默认方向：学习顺序从第 1 站往后读，更新时间新的在前 */
export const TECH_SORT_DEFAULTS: Record<TechSortKey, SortDirection> = {
  order: 'asc',
  updated: 'desc',
};

/**
 * 这一页在 localStorage 里的页面标识：对应路由 `/tech/notes`
 * （拼法见 `@/utils/page-storage`）。
 */
export const NOTES_STORAGE_SCOPE = 'tech-notes';

/**
 * 笔记正文缓存的范围：最多留这么多篇、最久认这么久。
 * 这一页命中缓存就不再补后台请求，TTL 是正文唯一的时间兜底（过期按「没缓存」重取）。
 */
export const NOTE_CACHE_LIMIT = 20;

export const NOTE_CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * 原样存字符串的编解码：没写过就是空串。
 * 列表的关键词、指定日期与分类键都用它——三者都只是「一段原样保留的文本」。
 */
export const TEXT_CODEC: StoredCodec<string> = {
  decode: (raw) => raw ?? '',
  encode: (value) => value,
};

/**
 * 列表筛选的存储键：关键词、时间范围、指定日期、分类分四个键存。
 * 和英语笔记页一样黏住——刷新页面重新进入仍沿用上次的条件。
 */
export const NOTES_FILTER_KEYWORD_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-keyword',
);

export const NOTES_FILTER_RANGE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-range',
);

export const NOTES_FILTER_DATE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-date',
);

export const NOTES_FILTER_CATEGORY_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'notes-filter-category',
);

/**
 * 已选分类键的编解码：存 JSON 字符串数组，逐项校验去重；没写过、写坏了回落空数组
 * （全部分类）。空数组是「不按分类筛」的合法默认态，区别于用户主动一个都不勾的边界情形。
 */
export const CATEGORY_KEYS_CODEC: StoredCodec<string[]> = {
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

    const RAW_KEYS = parsed.filter(
      (item): item is string => typeof item === 'string',
    );

    return [...new Set(RAW_KEYS)];
  },
  encode: (value) => JSON.stringify(value),
};

/**
 * 分组显示的存储键：刷新页面后保持上次的选择。
 * 默认开启——表格一进来就按分类切段（网格里分类本身是文件夹，分组那一行自动收起）。
 */
export const GROUPED_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'grouped',
);

/**
 * 展示形态：文件夹网格（默认）与表格。
 * 第一项是默认档——没切过、存储被清掉的页面进来就是网格。
 */
export const VIEW_MODES = ['grid', 'table'] as const;

/** 这一页可切的展示形态 */
export type TechViewMode = (typeof VIEW_MODES)[number];

/** 展示形态的存储键：刷新页面后保持上次切到的形态 */
export const VIEW_MODE_STORAGE_KEY = scopedStorageKey(
  NOTES_STORAGE_SCOPE,
  'view-mode',
);

/** 时间范围的编解码：只认六档，写坏的存储值回落「全部时间」 */
export const NOTES_FILTER_RANGE_CODEC = createChoiceCodec<NotesTimeRange>(
  ['all', 'hour', 'day', 'week', 'month', 'date'],
  'all',
);

/**
 * 归档勾选框的说明：技术笔记没有归档目录，「归档」只改 learn-tech 记录里的标记，
 * 笔记正文与所在分类都不动，所以勾完还留在列表里。
 */
export const TECH_MASTERED_HINTS = {
  done: '已归档：记录里标记为已掌握，再点一次就取消',
  pending: '归档只改记录标记（不动笔记正文），之后可以取消',
} as const;

/** 归档的二次确认层：归档之后还能取消，文案不能说成不可逆 */
export const TECH_MASTER_CONFIRM = {
  confirmLabel: '归档',
  description: '会把这条记录在 learn-tech 里标为已掌握；笔记正文和分类都不动。',
  title: '把这条记录归档？',
} as const;

/** 取消归档的二次确认层 */
export const TECH_RESTORE_CONFIRM = {
  confirmLabel: '取消归档',
  description: '会把这条记录恢复为未掌握，之后还能再归档。',
  title: '取消归档？',
} as const;
