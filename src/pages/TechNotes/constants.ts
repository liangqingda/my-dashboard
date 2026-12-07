/**
 * 技术笔记模块的常量。
 * 分类的键、中文标题不在这里：唯一来源是 learn-tech 的索引，由中间件随数据下发。
 */

/** 表格里字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 关键词搜索框的占位文案：说明能搜哪几类字段 */
export const SEARCH_PLACEHOLDER = '搜标题、结论、标签';

/** 搜索框宽度：够放下常见关键词，又不把筛选行挤换行 */
export const SEARCH_WIDTH = 240;

/**
 * 这一页在 localStorage 里的页面标识：对应路由 `/tech/notes`
 * （拼法见 `@/utils/page-storage`）。
 */
export const NOTES_STORAGE_SCOPE = 'tech-notes';

/**
 * 笔记正文缓存的范围：最多留这么多篇、最久认这么久，口径与英语笔记页一致。
 */
export const NOTE_CACHE_LIMIT = 20;

export const NOTE_CACHE_TTL_MS = 10 * 60 * 1000;
