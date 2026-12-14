/**
 * 数据库页的纯函数：单元格文本、条数 / 时长口径、对象类型的展示名。
 */

import type { DbCell, DbObjectKind, DbTarget } from '../types';

/** 对象类型档 → 展示名 */
export const OBJECT_KIND_LABELS: Record<DbObjectKind, string> = {
  matview: '物化视图',
  partitioned: '分区表',
  table: '表',
  view: '视图',
};

/**
 * 这档对象有没有自己的物理实体（体积、行数、索引）。
 *
 * 普通视图只是查询的别名，既不落盘也没有索引与行统计；物化视图与分区表都有实体
 * （分区表的数字由叶子分区汇总，服务端已处理好）。结构页据此决定摆不摆统计与索引区。
 */
export const hasOwnStorage = (kind: DbObjectKind): boolean => kind !== 'view';

/** 条数口径：精确值直接给数字，估算值前面加「约」 */
export const describeTotal = (total: number, exact: boolean): string =>
  exact ? `${total.toLocaleString('zh-CN')} 行` : `约 ${total.toLocaleString('zh-CN')} 行`;

/** 秒数 → 「3 天 4 小时」「12 分钟」这类粗口径 */
export const formatUptime = (seconds: number): string => {
  if (seconds < 60) {
    return `${Math.max(0, Math.round(seconds))} 秒`;
  }

  if (seconds < 3600) {
    return `${Math.round(seconds / 60)} 分钟`;
  }

  if (seconds < 86_400) {
    return `${Math.round(seconds / 3600)} 小时`;
  }

  return `${Math.floor(seconds / 86_400)} 天 ${Math.round((seconds % 86_400) / 3600)} 小时`;
};

/**
 * 单元格 → 一行文本。
 *
 * `null` 不在文本里表达（页面给它单独的空值样式），这里的入参已经是非空值：
 * 数字 / 布尔直接转字符串，对象与数组由服务端预先序列化成 JSON 文本。
 */
export const cellText = (cell: Exclude<DbCell, null>): string =>
  typeof cell === 'string' ? cell : String(cell);

/**
 * 标识符加引号：页面里拼 SQL 片段（建表语句、drop index）时统一走这里。
 *
 * 与服务端 `quoteIdent` 同一口径：双引号包裹、内部双引号翻倍。
 */
export const identifierOf = (name: string): string => `"${name.replace(/"/gu, '""')}"`;

/** 选中对象的稳定键：切表时用来重建数据视图、判断是否同一张表 */
export const targetKeyOf = (target: DbTarget): string =>
  `${target.database}.${target.schema}.${target.name}`;
