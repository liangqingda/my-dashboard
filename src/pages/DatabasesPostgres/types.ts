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

/** 一个库：整库与用户对象两档体积，口径不同，别互相加 */
export type DbDatabase = {
  /** 库名 */
  name: string;
  /** 整库体积（字节，`pg_database_size`，含 `pg_catalog` 系统目录） */
  sizeBytes: number;
  /** 整库体积的人类可读形式 */
  sizePretty: string;
  /** 用户对象合计体积（字节，与目录树同一口径，可逐项相加） */
  userBytes: number;
  /** 用户对象合计体积的人类可读形式 */
  userPretty: string;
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
  /** 每行的定位标识（JSON），`null` = 这一行不可定位 */
  rowIds: Array<string | null>;
  /** 定位用的键：主键列名；空数组表示按 `ctid` 定位 */
  keys: string[];
  /** 是否可改：普通表且有可用的定位方式 */
  editable: boolean;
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

/** 一条 SQL 的结果集 */
export type DbQueryResult = {
  /** command tag（`SELECT` / `INSERT` / `ALTER TABLE` …） */
  command: string;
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

/** 右侧视图：数据 / 结构 / SQL / 会话 / 运维 */
export type DbTab = 'data' | 'structure' | 'sql' | 'sessions' | 'maintenance';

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

/** 执行档位：浏览（只读）/ 编辑（加数据写入）/ 管理（全放行） */
export type DbMode = 'browse' | 'edit' | 'admin';

/** 语句大类：与 `db-guard.ts` 同一份 */
export type DbStatementKind = 'read' | 'write' | 'ddl' | 'admin';

/** 一条语句的分类结果 */
export type DbClassifiedStatement = {
  /** 语句原文（截到 200 字符） */
  text: string;
  /** 大类 */
  kind: DbStatementKind;
  /** 危险点 */
  danger: string[];
  /** 必须裸跑（不进事务） */
  bare: boolean;
  /** 确认时要手打的短语 */
  confirmPhrase: string;
};

/** 执行前的预检 */
export type DbPreview = {
  /** 当前档位 */
  mode: DbMode;
  /** 最严重的一档 */
  kind: DbStatementKind;
  /** 当前档位是否放行 */
  allowed: boolean;
  /** 逐条分类 */
  statements: DbClassifiedStatement[];
  /** 是否要二次确认 */
  requiresConfirm: boolean;
  /** 手打短语 */
  confirmPhrase: string;
  /** 是否需要裸跑 */
  bare: boolean;
  /** 预计影响行数 */
  estimate: number | null;
  /** 不放行的原因 */
  reason: string;
};

/** 逐条执行结果 */
export type DbStatementOutcome = {
  /** 语句开头 */
  text: string;
  /** command tag */
  command: string;
  /** 影响行数 */
  affected: number;
};

/** 一次执行的完整结果 */
export type DbExecution = {
  /** 档位 */
  mode: DbMode;
  /** 最严重的一档 */
  kind: DbStatementKind;
  /** 逐条结果 */
  statements: DbStatementOutcome[];
  /** 总耗时（毫秒） */
  durationMs: number;
  /** 最后一条有结果集的语句 */
  result: DbQueryResult | null;
  /** 执行前的快照 */
  snapshot: { path: string; bytes: number } | null;
  /** 旁路说明（快照 / 日志失败这类） */
  note: string;
};

/** 行级写入的结果 */
export type DbMutation = {
  /** 影响行数 */
  affected: number;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 实际执行的语句（参数已换回字面量） */
  statement: string;
};

/** 表健康的一行 */
export type DbTableHealth = {
  /** schema */
  schema: string;
  /** 表名 */
  name: string;
  /** 活行数 */
  liveTuples: number;
  /** 死行数 */
  deadTuples: number;
  /** 顺序扫描 */
  seqScans: number;
  /** 索引扫描 */
  indexScans: number;
  /** 最近 vacuum */
  lastVacuum: string | null;
  /** 体积（字节） */
  sizeBytes: number;
  /** 人类可读体积 */
  sizePretty: string;
};

/** 一把锁 */
export type DbLock = {
  /** 进程 id */
  pid: number;
  /** 角色 */
  username: string | null;
  /** 库 */
  database: string | null;
  /** 锁对象类型 */
  lockType: string;
  /** 关系名 */
  relation: string | null;
  /** 锁模式 */
  mode: string;
  /** 是否已获得 */
  granted: boolean;
  /** 已跑秒数 */
  seconds: number | null;
  /** 语句开头 */
  query: string | null;
};

/** 实例健康快照 */
export type DbHealth = {
  /** 库名 */
  database: string;
  /** 库体积 */
  sizePretty: string;
  /** 缓存命中率（0–1） */
  cacheHitRate: number;
  /** 提交次数 */
  commits: number;
  /** 回滚次数 */
  rollbacks: number;
  /** 死锁次数 */
  deadlocks: number;
  /** 临时文件体积 */
  tempPretty: string;
  /** 表统计 */
  tables: DbTableHealth[];
  /** 未使用索引 */
  unusedIndexes: Array<{
    /** schema */
    schema: string;
    /** 表名 */
    table: string;
    /** 索引名 */
    name: string;
    /** 人类可读体积 */
    sizePretty: string;
  }>;
  /** 锁 */
  locks: DbLock[];
  /** 已装扩展 */
  installedExtensions: string[];
  /** 可装未装扩展 */
  availableExtensions: string[];
};

/** 一条执行记录 */
export type DbLogEntry = {
  /** 执行时刻（ISO） */
  at: string;
  /** 库 */
  database: string;
  /** 语句 */
  sql: string;
  /** 档位 */
  mode: DbMode;
  /** 语句大类 */
  kind: DbStatementKind;
  /** 是否成功 */
  ok: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
  /** command tag */
  command: string;
  /** 影响行数 */
  affected: number;
  /** 失败原因 */
  message: string;
  /** 执行前的快照路径 */
  snapshot: string;
};
