/** PostgreSQL 接口两端共用的传输类型。 */

/** 排序方向 */
export type DbSortDirection = 'asc' | 'desc';

/** 一条执行记录 */
export type DbLogEntry = {
  /** 执行时刻（ISO） */
  at: string;
  /** 库 */
  database: string;
  /** 语句全文（多句按原样存，用 `; ` 连接） */
  sql: string;
  /** 当时选中的档位 */
  mode: DbMode;
  /** 语句大类 */
  kind: DbStatementKind;
  /** 是否成功 */
  ok: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 最后一条语句的 command tag */
  command: string;
  /** 影响行数（最后一条语句） */
  affected: number;
  /** 失败原因；成功为空串 */
  message: string;
  /** 这次执行前的快照路径；没备份为空串 */
  snapshot: string;
};

/** 备份结果 */
export type DbSnapshot = {
  /** 落盘路径 */
  path: string;
  /** 文件体积（字节） */
  bytes: number;
};

/** 数据库对象类型：普通表 / 分区表 / 视图 / 物化视图 */
export type DbObjectKind = 'table' | 'partitioned' | 'view' | 'matview';

/** 一条可浏览的对象（表 / 视图） */
export type DbObject = {
  /** 名称 */
  name: string;
  /** 类型档 */
  kind: DbObjectKind;
  /** 规划器估算行数（`reltuples`），未 ANALYZE 时可能是 -1 / 0 */
  rowEstimate: number;
  /** 含索引与 TOAST 的总体积（字节） */
  sizeBytes: number;
  /** 人类可读体积 */
  sizePretty: string;
  /** 表注释 */
  comment: string | null;
};

/** 一个 schema 下的对象清单 */
export type DbSchema = {
  /** schema 名 */
  name: string;
  /** 对象 */
  objects: DbObject[];
};

/** 一个库的规模：整库与业务对象两档体积，口径不同，别互相加 */
export type DbDatabase = {
  /** 库名 */
  name: string;
  /** 整库体积（字节，`pg_database_size`，含 `pg_catalog` 系统目录） */
  sizeBytes: number;
  /** 整库体积的人类可读形式 */
  sizePretty: string;
  /** 业务对象合计体积（字节，不含系统 schema；下拉标签用这档） */
  userBytes: number;
  /** 业务对象合计体积的人类可读形式 */
  userPretty: string;
};

/** 实例概览：版本、连接、关键参数、扩展与库清单 */
export type DbOverview = {
  /** 服务端版本号（如 18.4） */
  serverVersion: string;
  /** `version()` 的整段输出 */
  versionText: string;
  /** 监听端口 */
  port: string;
  /** 数据目录 */
  dataDirectory: string;
  /** 实例启动时间（ISO） */
  startedAt: string;
  /** 已运行秒数 */
  uptimeSeconds: number;
  /** 当前连接数 */
  connections: number;
  /** 连接上限 */
  maxConnections: number;
  /** 共享缓冲 */
  sharedBuffers: string;
  /** 单算子可用内存 */
  workMem: string;
  /** WAL 级别 */
  walLevel: string;
  /** 归档模式 */
  archiveMode: string;
  /** 预加载库（`pg_stat_statements` 是否可用看这里） */
  sharedPreloadLibraries: string;
  /** I/O 计时是否打开 */
  trackIoTiming: string;
  /** 已安装扩展 */
  extensions: string[];
  /** 可连接的库 */
  databases: DbDatabase[];
};

/** 表结构里的列 */
export type DbColumn = {
  /** 列名 */
  name: string;
  /** 带修饰的类型名（如 `character varying(32)`） */
  type: string;
  /** 是否可空 */
  nullable: boolean;
  /** 默认值表达式 */
  default: string | null;
  /** 列注释 */
  comment: string | null;
  /** 是否主键成员 */
  primary: boolean;
};

/** 表结构里的索引 */
export type DbIndex = {
  /** 索引名 */
  name: string;
  /** 建索引语句 */
  definition: string;
  /** 是否唯一索引 */
  unique: boolean;
  /** 是否主键索引 */
  primary: boolean;
  /** 扫描次数（`pg_stat_user_indexes`） */
  scans: number;
  /** 体积（字节） */
  sizeBytes: number;
  /** 人类可读体积 */
  sizePretty: string;
};

/** 一张表的完整结构 */
export type DbTable = {
  /** schema 名 */
  schema: string;
  /** 表名 */
  name: string;
  /** 对象类型档 */
  kind: DbObjectKind;
  /** 总字节 */
  totalBytes: number;
  /** 表本身字节 */
  tableBytes: number;
  /** 索引字节 */
  indexBytes: number;
  /** 人类可读的总字节 */
  totalPretty: string;
  /** 活行数（统计信息） */
  liveTuples: number;
  /** 死行数 */
  deadTuples: number;
  /** 列 */
  columns: DbColumn[];
  /** 索引 */
  indexes: DbIndex[];
};

/** 一条客户端会话 */
export type DbSession = {
  /** 进程 id */
  pid: number;
  /** 用户名 */
  username: string | null;
  /** 所在库 */
  database: string | null;
  /** 状态（active / idle / idle in transaction …） */
  state: string | null;
  /** 等待类型 */
  waitType: string | null;
  /** 等待事件 */
  waitEvent: string | null;
  /** 语句已跑秒数（没有语句时为 null） */
  querySeconds: number | null;
  /** 语句开头（截到 400 字符） */
  query: string | null;
};

/** 页面档位：浏览 / 编辑 / 管理 */
export type DbMode = 'browse' | 'edit' | 'admin';

/** 一次预检的结果：页面据此在确认弹窗里说清楚「会发生什么」 */
export type DbPreview = {
  /** 当前档位 */
  mode: DbMode;
  /** 最严重的一档 */
  kind: DbStatementKind;
  /** 当前档位是否允许执行 */
  allowed: boolean;
  /** 逐条分类 */
  statements: DbClassifiedStatement[];
  /** 是否需要二次确认 */
  requiresConfirm: boolean;
  /** 需要手打的短语 */
  confirmPhrase: string;
  /** 是否需要裸跑（不进事务） */
  bare: boolean;
  /** 预计影响行数（单条读 / 写且能取到计划时给） */
  estimate: number | null;
  /** 不允许时的原因（能直接给用户看） */
  reason: string;
};

/** 逐条执行的结果 */
export type DbStatementOutcome = {
  /** 语句开头（长语句截断显示） */
  text: string;
  /** command tag */
  command: string;
  /** 影响行数 */
  affected: number;
};

/** 一次执行的结果 */
export type DbExecution = {
  /** 档位 */
  mode: DbMode;
  /** 最严重的一档 */
  kind: DbStatementKind;
  /** 逐条结果 */
  statements: DbStatementOutcome[];
  /** 总耗时 */
  durationMs: number;
  /** 最后一条有结果集的语句（`INSERT … RETURNING`、`SELECT` 都在这里） */
  result: DbQueryResult | null;
  /** 这次执行前的快照 */
  snapshot: DbSnapshot | null;
  /** 快照 / 日志这类旁路动作的说明（失败也给一句，不假装成功） */
  note: string;
};

/** 语句大类：读 / 写数据 / 改结构 / 运维与会话 */
export type DbStatementKind = 'read' | 'write' | 'ddl' | 'admin';

/** 一条语句的分类结果 */
export type DbClassifiedStatement = {
  /** 原始语句（去掉首尾空白与结尾分号） */
  text: string;
  /** 大类 */
  kind: DbStatementKind;
  /** 危险点：「删除整表」「没有 WHERE 的更新」这类，空数组表示常规操作 */
  danger: string[];
  /** 不能放进事务块、必须裸跑（VACUUM、CREATE INDEX CONCURRENTLY、CREATE DATABASE…） */
  bare: boolean;
  /** 执行前要手打的确认短语；不危险时为空串 */
  confirmPhrase: string;
};

/** 一张表的运行统计 */
export type DbTableHealth = {
  /** schema */
  schema: string;
  /** 表名 */
  name: string;
  /** 活行数 */
  liveTuples: number;
  /** 死行数 */
  deadTuples: number;
  /** 顺序扫描次数 */
  seqScans: number;
  /** 索引扫描次数 */
  indexScans: number;
  /** 最近一次 vacuum（自动或手动） */
  lastVacuum: string | null;
  /** 体积（字节） */
  sizeBytes: number;
  /** 人类可读体积 */
  sizePretty: string;
};

/** 一条没被用过的索引 */
export type DbUnusedIndex = {
  /** schema */
  schema: string;
  /** 表名 */
  table: string;
  /** 索引名 */
  name: string;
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
  /** 关系名（没有关系对象时为 null） */
  relation: string | null;
  /** 锁模式 */
  mode: string;
  /** 是否已获得（false = 正在等） */
  granted: boolean;
  /** 语句跑了多少秒 */
  seconds: number | null;
  /** 语句开头 */
  query: string | null;
};

/** 健康快照 */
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
  unusedIndexes: DbUnusedIndex[];
  /** 锁 */
  locks: DbLock[];
  /** 已装扩展 */
  installedExtensions: string[];
  /** 可装但没装的扩展 */
  availableExtensions: string[];
};

/** 一次行级写入的结果 */
export type DbMutation = {
  /** 影响行数 */
  affected: number;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 实际执行的语句（已把参数换回字面量，只用于展示） */
  statement: string;
};

/** 一个单元格的值：日期 / 二进制 / 大数都归一化成前端能直接渲染的形状 */
export type DbCell = string | number | boolean | null;

/** 一列的名字与类型名（`pg_type.typname`，如 `int4` / `jsonb`） */
export type DbResultColumn = {
  /** 列名 */
  name: string;
  /** 类型名 */
  type: string;
};

/** 一次查询的结果 */
export type DbQueryResult = {
  /** 语句类型（`SELECT` / `INSERT` / `ALTER TABLE` …，PG 的 command tag） */
  command: string;
  /** 结果列 */
  columns: DbResultColumn[];
  /** 结果行（按列顺序）；对象 / 数组已转成文本 */
  rows: DbCell[][];
  /** 实际返回的行数（截断前） */
  rowCount: number;
  /** 是否因为超过上限被截断 */
  truncated: boolean;
  /** 语句耗时（毫秒，不含建连接） */
  durationMs: number;
};

/** 服务端排序 */
export type DbRowSort = {
  /** 排序列（必须是这一张表的列） */
  column: string;
  /** 方向 */
  direction: DbSortDirection;
};

/** 单列筛选支持的操作符 */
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

/** 服务端筛选 */
export type DbRowFilter = {
  /** 过滤列 */
  column: string;
  /** 操作符 */
  operator: DbFilterOperator;
  /** 比较值（`isNull` / `isNotNull` 忽略） */
  value: string;
};

/** 数据页的一列：带上是否主键，前端据此定默认排序列 */
export type DbRowsColumn = DbResultColumn & {
  /** 是否主键成员 */
  primary: boolean;
};

/** 一页数据 */
export type DbRowsPage = {
  /** 列 */
  columns: DbRowsColumn[];
  /** 行（按列顺序） */
  rows: DbCell[][];
  /** 每行的定位标识（JSON），`null` = 这一行不可定位，不能改也不能删 */
  rowIds: Array<string | null>;
  /** 定位用的键：主键列名；没有主键时为空数组 */
  keys: string[];
  /** 是否支持新增；改删还要求有主键 */
  editable: boolean;
  /** 当前页（从 0 开始） */
  page: number;
  /** 每页条数 */
  pageSize: number;
  /** 总行数：`totalExact` 为 false 时是估算值 */
  total: number;
  /** 总数是否精确（`count(*)` 成功才算） */
  totalExact: boolean;
  /** 是否还有下一页 */
  hasNext: boolean;
  /** 查询耗时（毫秒） */
  durationMs: number;
};

/** 翻页、排序和筛选共用的请求参数。 */
export type DbRowsOptions = {
  page: number;
  pageSize: number;
  sort?: DbRowSort;
  filter?: DbRowFilter;
  refresh?: boolean;
};
