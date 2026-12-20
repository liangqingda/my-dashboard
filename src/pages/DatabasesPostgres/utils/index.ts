/**
 * 数据库页的纯函数：单元格文本、条数 / 时长口径、对象类型的展示名、结果表格的列宽。
 */

import type { DbCell, DbObjectKind, DbResultColumn, DbTarget } from '../types';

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

/**
 * 是不是 PG 自带的系统 schema：`information_schema` 与 `pg_` 前缀的系统目录。
 * 与服务端「业务对象合计体积」排除系统 schema 的口径一致；临时命名空间 `pg_temp_*`
 * 服务端已不进目录树，这里不用再兜。
 */
export const isSystemSchema = (name: string): boolean =>
  name === 'information_schema' || name.startsWith('pg_');

/** 宽度档：只决定这一列最少 / 最多留多宽，具体宽度看这一列的内容 */
type WidthTier = 'bool' | 'date' | 'number' | 'text' | 'time' | 'timestamp';

/** 每档最少字符数：表头与短值不要压到读不出来（时间戳要留够一整条，哪怕这一页全是 NULL） */
const MIN_CHARS: Record<WidthTier, number> = {
  bool: 4,
  date: 10,
  number: 4,
  text: 8,
  time: 8,
  timestamp: 20,
};

/** 每档最多字符数：超长值不再加宽，尾部交给省略 + hover tip（`text` 这一档即「不为最长值兜底」） */
const MAX_CHARS: Record<WidthTier, number> = {
  bool: 6,
  date: 12,
  number: 12,
  text: 24,
  time: 16,
  timestamp: 32,
};

/**
 * 类型串 → 宽度档。同一份结果会收到两套口径：`pg_type.typname`（`int4` / `varchar` /
 * `timestamp`，SQL 台走这条）与 `format_type()`（`integer` / `character varying(50)` /
 * `timestamp without time zone`，数据视图走这条）。两套都收在这里，认不出的落文本档；
 * 只认一套的话，另一种口径的整张表会退回「所有列平分」——短值列白占正文宽度、定长列被挤断。
 */
const TIER_BY_TYPE: Record<string, WidthTier> = {
  bigint: 'number',
  bool: 'bool',
  boolean: 'bool',
  date: 'date',
  decimal: 'number',
  'double precision': 'number',
  float4: 'number',
  float8: 'number',
  int2: 'number',
  int4: 'number',
  int8: 'number',
  integer: 'number',
  interval: 'time',
  money: 'number',
  numeric: 'number',
  oid: 'number',
  real: 'number',
  smallint: 'number',
  time: 'time',
  'time with time zone': 'time',
  'time without time zone': 'time',
  timestamp: 'timestamp',
  'timestamp with time zone': 'timestamp',
  'timestamp without time zone': 'timestamp',
  timestamptz: 'timestamp',
  timetz: 'time',
};

/** 类型串 → 档：先切掉 `(50)` 这类长度修饰，`character varying` 这类认不出的落文本档 */
const tierOf = (type: string): WidthTier =>
  TIER_BY_TYPE[type.replace(/\(.*$/, '').trim().toLowerCase()] ?? 'text';

/** 一行文本折算成字符宽：CJK / 全角算 2，其余（数字、空格、标点）算 1 */
const charUnits = (text: string): number => {
  let units = 0;

  for (const char of text) {
    units += (char.codePointAt(0) ?? 0) > 0xff ? 2 : 1;
  }

  return units;
};

/** 采样行数：一页里前 100 行足够定常态宽度 */
const SAMPLE_ROWS = 100;

/** 单元格左右内边距（`th` / `td` 各 12px）：`box-sizing: border-box` 下宽度要含这一段 */
const CELL_PADDING_PX = 24;

/**
 * 字符数之外至少再留的一字符：表头排序图标占位、`tabular-nums` 与 `ch` 的亚像素差都要吃位置。
 * 只按字符数卡死时，刚好 N 位的值（`oid` 的 `1213`）会被截成 N-1 位加省略号——长度确定的列
 * 被省略号截掉正是文档禁止的那种「宽度给错了」。
 */
const CELL_SPARE_CHARS = 1;

/**
 * 一列按内容要的字符数：表头标题（不折行）与采样行里最长的一条取大，再夹进这一档的上下限。
 * 「最多」只压数据值，不压表头：表头是固定文案，被省略号截掉没有替代读法（tip 也扫不回一排
 * 标题），所以封顶至少放到表头自身的宽度。
 */
const charsOfColumn = (column: DbResultColumn, index: number, sample: readonly DbCell[][]): number => {
  const tier = tierOf(column.type);
  let chars = charUnits(column.name);

  for (const row of sample) {
    const cell = row[index];

    chars = Math.max(chars, charUnits(cell === null ? 'NULL' : cellText(cell)));
  }

  return Math.min(
    Math.max(chars, MIN_CHARS[tier]),
    Math.max(MAX_CHARS[tier], charUnits(column.name)),
  );
};

/** 一列的宽度计划：`null` 表示这一列吃剩余宽度（fixed 布局下不写宽度的列平分剩余） */
export type ColumnWidthPlan = {
  /** 每列的 `width` 值；`null` 的列不写宽度 */
  widths: (string | null)[];
  /** 表格总宽下限（`calc` 表达式）：各列字符数求和 + 内边距，窄于一屏时横向滚、不压列 */
  minWidth: string;
};

/**
 * 按内容给动态列的表格排宽度（口径见 `docs/ui-components.md`「动态列的表格按采样内容算宽」）。
 *
 * 类型只定这一列的上下限，宽度取表头与采样行里最长的一条，写成 `calc(Nch + 内边距)`——
 * `ch` 跟着根字号流体缩放，比给动态列拍一个 `rem` 更贴内容。文本列里只留采样最长的
 * 那一列不写宽度、吃剩余，其余列按内容定死：一张表只留一个吸收列，短值列才不会被
 * 摊成和正文列一样宽；没有文本列（整表都是短值列）时退而让最宽的一列吸收。
 *
 * 吸收列在总宽下限里按自己的字符数计（不是退到最少字符数）：窄屏时吸收列拿到的是
 * 「表格总宽 − 其余列声明」，把它按最少算就是让唯一的长文本列只剩一个下限宽度，
 * 读者最想看的那列反而最先被压成省略号。
 *
 * @param columns 结果列（类型来自 `pg_type.typname` 或 `format_type()` 都认）
 * @param rows 当前页的行，用于采样
 * @param actionChars 操作列占的字符数，没给就没有操作列
 */
export const planColumnWidths = (
  columns: readonly DbResultColumn[],
  rows: readonly DbCell[][],
  actionChars?: number,
): ColumnWidthPlan => {
  const sample = rows.slice(0, SAMPLE_ROWS);
  const chars = columns.map((column, index) => charsOfColumn(column, index, sample));
  const tiers = columns.map((column) => tierOf(column.type));
  const textIndexes = tiers.flatMap((tier, index) => (tier === 'text' ? [index] : []));
  const candidates = textIndexes.length > 0 ? textIndexes : chars.map((_, index) => index);
  const absorb = candidates.length > 0
    ? candidates.reduce((best, index) => (chars[index] > chars[best] ? index : best), candidates[0])
    : -1;

  const widthOf = (count: number) => `calc(${count + CELL_SPARE_CHARS}ch + ${CELL_PADDING_PX}px)`;
  const minChars = chars.reduce((sum, value) => sum + value + CELL_SPARE_CHARS, 0)
    + (actionChars ?? 0);

  return {
    widths: [
      ...chars.map((value, index) => (index === absorb ? null : widthOf(value))),
      // 操作列也必须是定宽：不写宽度的列会一起分剩余，操作列会被摊宽
      ...(actionChars === undefined ? [] : [widthOf(actionChars)]),
    ],
    minWidth: `calc(${minChars}ch + ${(columns.length + (actionChars === undefined ? 0 : 1)) * CELL_PADDING_PX}px)`,
  };
};
