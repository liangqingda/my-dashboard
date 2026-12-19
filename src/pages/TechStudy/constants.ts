/**
 * 技术笔记页（`/tech/study`）的常量。
 * 分类的键与中文标题不在这里：学习笔记的分类就是 `study/` 的一级目录，由接口随数据下发。
 */

import type { SortDirection } from '@/hooks/useTableSort';
import {
  createChoiceCodec,
  type StoredCodec,
} from '@/utils/local-storage';
import { scopedStorageKey } from '@/utils/page-storage';

import type { StudyGroupBasis, StudySort, StudySortKey } from './types';

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 表格默认排序：更新时间新的在前——学习笔记按「最近写了哪篇」看得最多 */
export const DEFAULT_STUDY_SORT: StudySort = {
  direction: 'desc',
  key: 'updated',
};

/** 各列的自然默认方向：标题按拼音升序，更新时间新的在前 */
export const STUDY_SORT_DEFAULTS: Record<StudySortKey, SortDirection> = {
  title: 'asc',
  updated: 'desc',
};

/**
 * 这一页在 localStorage 里的页面标识：对应路由 `/tech/study`
 * （拼法见 `@/utils/page-storage`）。
 */
export const STUDY_STORAGE_SCOPE = 'tech-study';

/** 筛选面板的宽度与最大高度：只有关键词一行 + 分类清单，比方案页窄一点 */
export const FILTER_PANEL_WIDTH = 264;

export const FILTER_PANEL_MAX_HEIGHT = 'min(68vh, 560px)';

/**
 * 分组展示的存储键：刷新页面后保持上次的选择。
 * 默认关闭——与改动前一样平铺，用户自己打开才切段。
 */
export const STUDY_GROUPED_STORAGE_KEY = scopedStorageKey(
  STUDY_STORAGE_SCOPE,
  'grouped',
);

/** 分组依据的存储键：默认分类，写坏的存储值回落分类 */
export const STUDY_GROUP_BASIS_STORAGE_KEY = scopedStorageKey(
  STUDY_STORAGE_SCOPE,
  'group-basis',
);

/**
 * 按分类分组时是否再按目录层级细分的存储键：默认打开。
 * `study/database/表.md` 与 `study/database/表/…md` 会并成「表」这一级段；
 * 分类下全挤在同一目录时，一级分组只剩空壳段，默认细分才有意义，要平的直接关掉这一档。
 */
export const STUDY_GROUP_NESTED_STORAGE_KEY = scopedStorageKey(
  STUDY_STORAGE_SCOPE,
  'group-nested',
);

/**
 * 目录层级细分的编解码：只有明确存成 `'0'` 才算关，没写过按开。
 * 与 `FLAG_CODEC`（缺失即关）相反，这里「默认开」本身就是产品口径。
 */
export const STUDY_GROUP_NESTED_CODEC: StoredCodec<boolean> = {
  decode: (raw) => raw !== '0',
  encode: (value) => (value ? '1' : '0'),
};

/** 分组依据的编解码：只认两档，写坏的存储值回落分类 */
export const STUDY_GROUP_BASIS_CODEC = createChoiceCodec<StudyGroupBasis>(
  ['category', 'updated'],
  'category',
);
