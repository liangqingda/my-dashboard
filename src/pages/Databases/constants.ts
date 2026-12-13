/**
 * 数据库页的档位常量：分页档、右侧视图档、筛选操作符。
 */

import type { DbFilterOperator, DbMode, DbStatementKind, DbTab } from './types';

/** 每页条数档位 */
export const PAGE_SIZE_OPTIONS = [25, 50, 100, 200];

/** 默认每页条数 */
export const DEFAULT_PAGE_SIZE = 50;

/** 右侧视图的五个档：数据 / 结构 / SQL / 会话 / 运维 */
export const DB_TABS: ReadonlyArray<{ value: DbTab; label: string }> = [
  { value: 'data', label: '数据' },
  { value: 'structure', label: '结构' },
  { value: 'sql', label: 'SQL' },
  { value: 'sessions', label: '会话' },
  { value: 'maintenance', label: '运维' },
];

/** 三档模式：默认浏览，写操作要用户自己切档 */
export const DB_MODES: ReadonlyArray<{ value: DbMode; label: string }> = [
  { value: 'browse', label: '浏览' },
  { value: 'edit', label: '编辑' },
  { value: 'admin', label: '管理' },
];

/** 档位短名：跟在「当前档位：」后面那一句 */
export const MODE_LABELS: Record<DbMode, string> = {
  admin: '管理（全放行）',
  browse: '浏览（只读）',
  edit: '编辑（可写数据）',
};

/** 每档放行什么：切档时给一句人话，不用去翻文档 */
export const MODE_DESCRIPTIONS: Record<DbMode, string> = {
  admin: '全放行：DDL、运维、会话终止都可以执行，危险语句要手打确认短语',
  browse: '只读：SELECT / EXPLAIN / SHOW 之外的语句会被服务端拦下',
  edit: '可改数据：加上 INSERT / UPDATE / DELETE，不改结构',
};

/** 语句大类 → 展示名 */
export const STATEMENT_KIND_LABELS: Record<DbStatementKind, string> = {
  admin: '运维',
  ddl: '结构',
  read: '读',
  write: '写',
};

/** 语句大类 → 徽章色：读灰、写蓝、结构橙、运维紫 */
export const STATEMENT_KIND_COLORS: Record<DbStatementKind, string> = {
  admin: 'violet',
  ddl: 'orange',
  read: 'gray',
  write: 'blue',
};

/** SQL 台最多留几条历史：够翻回去点一下，不撑内存 */
export const SQL_HISTORY_LIMIT = 20;

/** 日志面板一次读多少条 */
export const LOG_LIMIT = 50;

/** 数据视图支持的筛选方式：顺序即下拉顺序 */
export const FILTER_OPERATORS: ReadonlyArray<{
  value: DbFilterOperator;
  label: string;
}> = [
  { value: 'eq', label: '等于' },
  { value: 'ne', label: '不等于' },
  { value: 'contains', label: '包含' },
  { value: 'gt', label: '大于' },
  { value: 'gte', label: '大于等于' },
  { value: 'lt', label: '小于' },
  { value: 'lte', label: '小于等于' },
  { value: 'isNull', label: '为空' },
  { value: 'isNotNull', label: '不为空' },
];

/** 不需要填值的操作符：输入框在这一档隐藏 */
export const NULL_OPERATORS: ReadonlyArray<DbFilterOperator> = ['isNull', 'isNotNull'];

/** SQL 台的占位文案：给一个能直接跑的示例 */
export const SQL_PLACEHOLDER =
  'select * from pg_catalog.pg_tables where schemaname = \'public\' limit 50';

/** SQL 台的长度上限：与服务端 `MAX_SQL_LENGTH` 同一档 */
export const MAX_SQL_LENGTH = 20_000;
