/**
 * 数据库页的契约类型：与 `scripts/vite/db*.ts` 的回包一一对应。
 *
 * 两侧同仓、同一次改动维护；服务端加字段时这边一起加，不留「可选兜底」。
 */

/** 对象类型档：普通表 / 分区表 / 视图 / 物化视图 */
export type DbObjectKind = 'table' | 'partitioned' | 'view' | 'matview';

/** 树里的一条对象 */
export type DbObject = {
  /** 名称 */
  name: string;
  /** 类型档 */
  kind: DbObjectKind;
  /** 规划器估算行数 */
  rowEstimate: number;
  /** 体积（字节） */
  sizeBytes: number;
  /** 人类可读体积 */
  sizePretty: string;
  /** 表注释 */
  comment: string | null;
};

/** 一个 schema 与其对象 */
export type DbSchema = {
  /** schema 名 */
  name: string;
  /** 对象 */
  objects: DbObject[];
};

/** 一个库 */
export type DbDatabase = {
  /** 库名 */
  name: string;
  /** 体积（字节） */
  sizeBytes: number;
  /** 人类可读体积 */
  sizePretty: string;
};

/** 实例概览 */
export type DbOverview = {
  /** 服务端版本号 */
  serverVersion: string;
  /** `version()` 全文 */
  versionText: string;
  /** 端口 */
  port: string;
  /** 数据目录 */
  dataDirectory: string;
  /** 启动时间（ISO） */
  startedAt: string;
  /** 已运行秒数 */
  uptimeSeconds: number;
  /** 当前连接数 */
  connections: number;
  /** 连接上限 */
  maxConnections: number;
  /** 共享缓冲 */
  sharedBuffers: string;
  /** 单算子内存 */
  workMem: string;
  /** WAL 级别 */
  walLevel: string;
  /** 归档模式 */
  archiveMode: string;
  /** 预加载库 */
  sharedPreloadLibraries: string;
  /** I/O 计时开关 */
  trackIoTiming: string;
  /** 已装扩展 */
  extensions: string[];
  /** 可连接的库 */
  databases: DbDatabase[];
};

/** 一列 */
export type DbColumn = {
  /** 列名 */
  name: string;
  /** 类型名 */
  type: string;
  /** 是否可空 */
  nullable: boolean;
  /** 默认值 */
  default: string | null;
  /** 注释 */
  comment: string | null;
  /** 是否主键成员 */
  primary: boolean;
};

/** 一个索引 */
export type DbIndex = {
  /** 索引名 */
  name: string;
  /** 建索引语句 */
  definition: string;
  /** 唯一索引 */
  unique: boolean;
  /** 主键索引 */
  primary: boolean;
  /** 扫描次数 */
  scans: number;
  /** 体积（字节） */
  sizeBytes: number;
  /** 人类可读体积 */
  sizePretty: string;
};

/** 一张表的结构 */
export type DbTable = {
  /** schema 名 */
  schema: string;
  /** 表名 */
  name: string;
  /** 类型档 */
  kind: DbObjectKind;
  /** 注释 */
  comment: string | null;
  /** 总体积 */
  totalBytes: number;
  /** 表体积 */
  tableBytes: number;
  /** 索引体积 */
  indexBytes: number;
  /** 人类可读总体积 */
  totalPretty: string;
  /** 活行数 */
  liveTuples: number;
  /** 死行数 */
  deadTuples: number;
  /** 列 */
  columns: DbColumn[];
  /** 索引 */
  indexes: DbIndex[];
};

/** 一个单元格：null 单独成态，其余按文本渲染 */
export type DbCell = string | number | boolean | null;

/** 结果列 */
export type DbResultColumn = {
  /** 列名 */
  name: string;
  /** 类型名 */
  type: string;
  /** 是否主键成员（数据接口才给） */
  primary?: boolean;
};

/** 一页数据 */
export type DbRowsPage = {
  /** 列 */
  columns: DbResultColumn[];
  /** 行 */
  rows: DbCell[][];
  /** 当前页（从 0 开始） */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 总行数 */
  total: number;
  /** 总数是否精确 */
  totalExact: boolean;
  /** 是否还有下一页 */
  hasNext: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
};

/** 只读 SQL 的执行结果 */
export type DbQueryResult = {
  /** 列 */
  columns: DbResultColumn[];
  /** 行 */
  rows: DbCell[][];
  /** 返回行数 */
  rowCount: number;
  /** 是否截断 */
  truncated: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
};

/** 一条会话 */
export type DbSession = {
  /** 进程 id */
  pid: number;
  /** 用户 */
  username: string | null;
  /** 库 */
  database: string | null;
  /** 状态 */
  state: string | null;
  /** 等待类型 */
  waitType: string | null;
  /** 等待事件 */
  waitEvent: string | null;
  /** 语句已跑秒数 */
  querySeconds: number | null;
  /** 语句开头 */
  query: string | null;
};

/** 当前选中的对象 */
export type DbTarget = {
  /** 库 */
  database: string;
  /** schema */
  schema: string;
  /** 名称 */
  name: string;
  /** 类型档 */
  kind: DbObjectKind;
};

/** 右侧视图：数据 / 结构 / SQL / 会话 */
export type DbTab = 'data' | 'structure' | 'sql' | 'sessions';

/** 排序方向 */
export type DbSortDirection = 'asc' | 'desc';

/** 服务端排序 */
export type DbRowSort = {
  /** 列名 */
  column: string;
  /** 方向 */
  direction: DbSortDirection;
};

/** 筛选操作符 */
export type DbFilterOperator =
  | 'eq'
  | 'ne'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'isNull'
  | 'isNotNull';

/** 单列筛选 */
export type DbRowFilter = {
  /** 列名 */
  column: string;
  /** 操作符 */
  operator: DbFilterOperator;
  /** 比较值 */
  value: string;
};
