/**
 * 技术知识库模块的常量：筛选项与占位符。
 * 分类的键与中文标题不在这里：唯一来源是 learn-tech 的索引，由中间件随数据下发。
 */

/** 字段缺失时的占位，避免出现空单元格 */
export const EMPTY_CELL = '—';

/** 分类下拉里「不按分类筛选」的选项，值为空串 */
export const ALL_CATEGORIES = '';

/** 关键词搜索框的占位文案：说明能搜哪几类字段 */
export const SEARCH_PLACEHOLDER = '搜索标题 / 结论 / 标签';

/** 搜索框宽度：够放下常见关键词，又不把筛选行挤换行 */
export const SEARCH_WIDTH = 208;

/** 首屏骨架屏的行数：只为给一个「正在读」的形状，不假装有数据 */
export const SKELETON_ROWS: readonly number[] = [0, 1, 2, 3, 4];

/**
 * 列表最多展示的条数：搜索与筛选始终作用于全量索引，只在展示前截断，
 * 所以「没有符合筛选的结果」不会因为只取了前 20 条而误判。
 */
export const LIST_LIMIT = 20;
