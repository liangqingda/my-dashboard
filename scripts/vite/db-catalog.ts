/**
 * 数据库目录与实例信息：概览、库 / schema / 表清单、表结构、会话。
 *
 * 全是 `pg_catalog` / `information_schema` 里的只读查询，不碰业务表；
 * 唯一的例外是 `pg_database_size` / `pg_total_relation_size` 这类体积函数。
 * 每条查询都经 `withReadOnlyClient` 跑在只读事务里，出问题由路由层翻成人话。
 */

import { queryRows, withReadOnlyClient } from './db-pool.ts';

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

/** 一个库的规模：整库与用户对象两档体积，口径不同，别互相加 */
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

/** 概览查询里的一行（`bigint` 在驱动里是字符串，统一 `Number` 收口） */
type OverviewRow = {
  server_version: string;
  version_text: string;
  port: string;
  data_directory: string;
  started_at: Date;
  uptime_seconds: string;
  max_connections: number;
  connections: number;
  shared_buffers: string;
  work_mem: string;
  wal_level: string;
  archive_mode: string;
  track_io_timing: string;
  shared_preload_libraries: string;
  extensions: string;
};

/** 库清单查询里的一行 */
type DatabaseRow = {
  name: string;
  size_bytes: string;
  size_pretty: string;
};

/** 用户对象合计查询里的一行（`bigint` 在驱动里是字符串） */
type UserSizeRow = {
  user_bytes: string;
  user_pretty: string;
};

/** 目录查询里的一行 */
type CatalogRow = {
  schema: string;
  name: string;
  kind: string;
  row_estimate: string;
  size_bytes: string;
  size_pretty: string;
  comment: string | null;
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
  /** 表注释 */
  comment: string | null;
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

/** 概览与库清单都要连维护库：`postgres` 一定存在，连它查 `pg_database` */
/** 系统库：实例级查询（会话、库清单）都在它上面跑，避免依赖某个业务库 */
export const MAINTENANCE_DATABASE = 'postgres';

/** `relkind` → 对象类型档 */
const toKind = (relkind: string): DbObjectKind => {
  if (relkind === 'p') {
    return 'partitioned';
  }

  if (relkind === 'v') {
    return 'view';
  }

  if (relkind === 'm') {
    return 'matview';
  }

  return 'table';
};

/**
 * 读一个库的用户对象合计体积：与目录树同一口径（表 / 分区表 / 视图 / 物化视图，
 * 排除 `pg_*` 与 `information_schema`），所以下拉框的数字能和树里逐项相加。
 *
 * 连不上该库时回落到整库：下拉标签宁可偏大，也不静默少报。
 *
 * @param database 库名
 * @param fallback 整库体积（读不到时兜底）
 * @returns 用户对象合计的字节与可读形式
 */
const readUserSize = async (
  database: string,
  fallback: { bytes: number; pretty: string },
): Promise<{ userBytes: number; userPretty: string }> => {
  try {
    const rows = await queryRows<UserSizeRow>(
      database,
      `select coalesce(sum(pg_total_relation_size(c.oid)), 0)::bigint as user_bytes,
              pg_size_pretty(coalesce(sum(pg_total_relation_size(c.oid)), 0)) as user_pretty
         from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
        where c.relkind in ('r', 'p', 'v', 'm')
          and n.nspname <> 'information_schema'
          and n.nspname !~ '^pg_'`,
    );
    const row = rows[0];

    return {
      userBytes: Number(row?.user_bytes ?? 0),
      userPretty: row?.user_pretty ?? '0 bytes',
    };
  } catch {
    return { userBytes: fallback.bytes, userPretty: fallback.pretty };
  }
};

/**
 * 读实例概览与库清单。
 *
 * @returns 版本、连接、关键参数、扩展与可连接的库
 */
export const readOverview = async (): Promise<DbOverview> => {
  const [rows, databases] = await Promise.all([
    queryRows<OverviewRow>(
      MAINTENANCE_DATABASE,
      `select current_setting('server_version') as server_version,
              version() as version_text,
              current_setting('port') as port,
              current_setting('data_directory') as data_directory,
              pg_postmaster_start_time() as started_at,
              extract(epoch from (now() - pg_postmaster_start_time()))::bigint as uptime_seconds,
              current_setting('max_connections')::int as max_connections,
              (select count(*)::int from pg_stat_activity) as connections,
              current_setting('shared_buffers') as shared_buffers,
              current_setting('work_mem') as work_mem,
              current_setting('wal_level') as wal_level,
              current_setting('archive_mode') as archive_mode,
              current_setting('track_io_timing') as track_io_timing,
              current_setting('shared_preload_libraries') as shared_preload_libraries,
              (select coalesce(string_agg(extname, ',' order by extname), '')
                 from pg_extension) as extensions`,
    ),
    queryRows<DatabaseRow>(
      MAINTENANCE_DATABASE,
      `select datname as name,
              pg_database_size(datname) as size_bytes,
              pg_size_pretty(pg_database_size(datname)) as size_pretty
         from pg_database
        where not datistemplate and datallowconn
        order by datname`,
    ),
  ]);

  const row = rows[0];

  if (!row) {
    throw new Error('读不到实例信息');
  }

  const sizedDatabases = await Promise.all(
    databases.map(async (item) => {
      const sizeBytes = Number(item.size_bytes);
      const sizePretty = item.size_pretty;
      const user = await readUserSize(item.name, {
        bytes: sizeBytes,
        pretty: sizePretty,
      });

      return { name: item.name, sizeBytes, sizePretty, ...user };
    }),
  );

  return {
    connections: row.connections,
    databases: sizedDatabases,
    dataDirectory: row.data_directory,
    extensions: row.extensions ? row.extensions.split(',') : [],
    maxConnections: row.max_connections,
    port: row.port,
    serverVersion: row.server_version,
    sharedBuffers: row.shared_buffers,
    sharedPreloadLibraries: row.shared_preload_libraries,
    startedAt: row.started_at.toISOString(),
    trackIoTiming: row.track_io_timing,
    uptimeSeconds: Number(row.uptime_seconds),
    versionText: row.version_text,
    walLevel: row.wal_level,
    archiveMode: row.archive_mode,
    workMem: row.work_mem,
  };
};

/**
 * 读一个库的全部用户对象，按 schema 分组。
 *
 * 本机这几个库都是几十张表的量级，一次读完再让前端折叠 / 搜索，
 * 比按 schema 逐层请求少很多往返。
 *
 * @param database 库名
 * @returns 按 schema 分组的对象清单（含还没有对象的 schema）
 */
export const readCatalog = async (database: string): Promise<DbSchema[]> => {
  /**
   * schema 单独列一遍：`public` 这类建好但还没有表的 schema 也要出现在目录里，
   * 否则「0 个 schema」会让人以为库里连 schema 都没有。
   */
  const schemaRows = await queryRows<{ name: string }>(
    database,
    `select n.nspname as name
       from pg_namespace n
      where n.nspname <> 'information_schema'
        and n.nspname !~ '^pg_'
      order by n.nspname`,
  );

  const rows = await queryRows<CatalogRow>(
    database,
    `select n.nspname as schema,
            c.relname as name,
            c.relkind as kind,
            greatest(c.reltuples, 0)::bigint as row_estimate,
            pg_total_relation_size(c.oid) as size_bytes,
            pg_size_pretty(pg_total_relation_size(c.oid)) as size_pretty,
            obj_description(c.oid, 'pg_class') as comment
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
      where c.relkind in ('r', 'p', 'v', 'm')
        and n.nspname <> 'information_schema'
        and n.nspname !~ '^pg_'
      order by n.nspname, c.relname`,
  );

  const schemas = new Map<string, DbSchema>();

  for (const row of schemaRows) {
    schemas.set(row.name, { name: row.name, objects: [] });
  }

  for (const row of rows) {
    let schema = schemas.get(row.schema);

    if (!schema) {
      schema = { name: row.schema, objects: [] };
      schemas.set(row.schema, schema);
    }

    schema.objects.push({
      comment: row.comment,
      kind: toKind(row.kind),
      name: row.name,
      rowEstimate: Number(row.row_estimate),
      sizeBytes: Number(row.size_bytes),
      sizePretty: row.size_pretty,
    });
  }

  return [...schemas.values()];
};

/** 表元信息查询的一行 */
type TableMetaRow = {
  oid: number;
  kind: string;
  comment: string | null;
  total_bytes: string;
  table_bytes: string;
  index_bytes: string;
  total_pretty: string;
  live_tuples: string;
  dead_tuples: string;
};

/** 列查询的一行 */
type ColumnRow = {
  name: string;
  type: string;
  nullable: boolean;
  default_value: string | null;
  comment: string | null;
  primary: boolean;
};

/** 索引查询的一行 */
type IndexRow = {
  name: string;
  definition: string;
  is_unique: boolean;
  is_primary: boolean;
  scans: string;
  size_bytes: string;
  size_pretty: string;
};

/** 分区父表的汇总统计：父表自身没有存储，按叶子分区求和 */
type PartitionTotalsRow = {
  total_bytes: string;
  table_bytes: string;
  index_bytes: string;
  total_pretty: string;
  live_tuples: string;
  dead_tuples: string;
};

/**
 * 分区父表的实体统计：`pg_total_relation_size` 与行统计对父表本身都是 0
 * （数据都在叶子分区里），直接显示会让人以为表是空的，所以按叶子分区求和。
 */
const PARTITION_TOTALS_SQL = `select coalesce(sum(pg_total_relation_size(t.relid)), 0) as total_bytes,
       coalesce(sum(pg_relation_size(t.relid)), 0) as table_bytes,
       coalesce(sum(pg_indexes_size(t.relid)), 0) as index_bytes,
       pg_size_pretty(coalesce(sum(pg_total_relation_size(t.relid)), 0)) as total_pretty,
       coalesce(sum((select s.n_live_tup from pg_stat_user_tables s where s.relid = t.relid)), 0)::bigint as live_tuples,
       coalesce(sum((select s.n_dead_tup from pg_stat_user_tables s where s.relid = t.relid)), 0)::bigint as dead_tuples
  from pg_partition_tree($1::regclass) t
 where t.isleaf`;

/**
 * 读一张表 / 视图的结构：列、索引、体积与行数估算。
 *
 * 分区父表没有自己的存储，体积与行数由叶子分区求和得到（见 `PARTITION_TOTALS_SQL`）；
 * 普通视图没有物理实体，体积与行数按数据库视角都是 0，页面据此不展示这两项。
 *
 * @param database 库名
 * @param schema schema 名
 * @param name 表名
 * @returns 结构；对象不存在时返回 null
 */
export const readTable = async (
  database: string,
  schema: string,
  name: string,
): Promise<DbTable | null> =>
  withReadOnlyClient(database, async (client) => {
    const metaResult = await client.query<TableMetaRow>(
      `select c.oid as oid,
              c.relkind as kind,
              obj_description(c.oid, 'pg_class') as comment,
              pg_total_relation_size(c.oid) as total_bytes,
              pg_relation_size(c.oid) as table_bytes,
              pg_indexes_size(c.oid) as index_bytes,
              pg_size_pretty(pg_total_relation_size(c.oid)) as total_pretty,
              coalesce((select n_live_tup from pg_stat_user_tables t where t.relid = c.oid), 0)::bigint as live_tuples,
              coalesce((select n_dead_tup from pg_stat_user_tables t where t.relid = c.oid), 0)::bigint as dead_tuples
         from pg_class c
         join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = $1 and c.relname = $2
          and c.relkind in ('r', 'p', 'v', 'm')
        limit 1`,
      [schema, name],
    );
    const meta = metaResult.rows[0];

    if (!meta) {
      return null;
    }

    /**
     * 体积与行数：普通表 / 视图 / 物化视图用 meta 自己的值；
     * 分区父表换成叶子分区的汇总，否则会显示成「0 bytes · 活行 0」。
     */
    const stats = {
      dead_tuples: meta.dead_tuples,
      index_bytes: meta.index_bytes,
      live_tuples: meta.live_tuples,
      table_bytes: meta.table_bytes,
      total_bytes: meta.total_bytes,
      total_pretty: meta.total_pretty,
    };

    if (meta.kind === 'p') {
      const totalsResult = await client.query<PartitionTotalsRow>(
        PARTITION_TOTALS_SQL,
        [String(meta.oid)],
      );
      const totals = totalsResult.rows[0];

      if (totals) {
        stats.dead_tuples = totals.dead_tuples;
        stats.index_bytes = totals.index_bytes;
        stats.live_tuples = totals.live_tuples;
        stats.table_bytes = totals.table_bytes;
        stats.total_bytes = totals.total_bytes;
        stats.total_pretty = totals.total_pretty;
      }
    }

    const columnsResult = await client.query<ColumnRow>(
      `select a.attname as name,
              format_type(a.atttypid, a.atttypmod) as type,
              not a.attnotnull as nullable,
              pg_get_expr(d.adbin, d.adrelid) as default_value,
              col_description(a.attrelid, a.attnum) as comment,
              exists (select 1
                        from pg_index i
                       where i.indrelid = a.attrelid
                         and i.indisprimary
                         and a.attnum = any(i.indkey)) as primary
         from pg_attribute a
         left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
        where a.attrelid = $1::oid and a.attnum > 0 and not a.attisdropped
        order by a.attnum`,
      [String(meta.oid)],
    );

    const indexesResult = await client.query<IndexRow>(
      `select ic.relname as name,
              pg_get_indexdef(i.indexrelid) as definition,
              i.indisunique as is_unique,
              i.indisprimary as is_primary,
              pg_relation_size(i.indexrelid) as size_bytes,
              pg_size_pretty(pg_relation_size(i.indexrelid)) as size_pretty,
              coalesce(s.idx_scan, 0)::bigint as scans
         from pg_index i
         join pg_class ic on ic.oid = i.indexrelid
         left join pg_stat_user_indexes s on s.indexrelid = i.indexrelid
        where i.indrelid = $1::oid
        order by i.indisprimary desc, i.indexrelid`,
      [String(meta.oid)],
    );

    return {
      columns: columnsResult.rows.map((column) => ({
        comment: column.comment,
        default: column.default_value,
        name: column.name,
        nullable: column.nullable,
        primary: column.primary,
        type: column.type,
      })),
      comment: meta.comment,
      deadTuples: Number(stats.dead_tuples),
      indexBytes: Number(stats.index_bytes),
      indexes: indexesResult.rows.map((index) => ({
        definition: index.definition,
        name: index.name,
        primary: index.is_primary,
        scans: Number(index.scans),
        sizeBytes: Number(index.size_bytes),
        sizePretty: index.size_pretty,
        unique: index.is_unique,
      })),
      kind: toKind(meta.kind),
      liveTuples: Number(stats.live_tuples),
      name,
      schema,
      tableBytes: Number(stats.table_bytes),
      totalBytes: Number(stats.total_bytes),
      totalPretty: stats.total_pretty,
    };
  });

/** 会话查询的一行 */
type SessionRow = {
  pid: number;
  username: string | null;
  database: string | null;
  state: string | null;
  wait_type: string | null;
  wait_event: string | null;
  query_seconds: string | null;
  query: string | null;
};

/**
 * 读当前客户端会话（含空闲事务与锁等待）。
 *
 * @returns 会话清单，最近活跃的排前面
 */
export const readSessions = async (): Promise<DbSession[]> => {
  const rows = await queryRows<SessionRow>(
    MAINTENANCE_DATABASE,
    `select pid,
            usename as username,
            datname as database,
            state,
            wait_event_type as wait_type,
            wait_event,
            extract(epoch from (now() - query_start))::bigint as query_seconds,
            left(query, 400) as query
       from pg_stat_activity
      where backend_type = 'client backend'
      order by query_start desc nulls last`,
  );

  return rows.map((row) => ({
    database: row.database,
    pid: row.pid,
    query: row.query,
    querySeconds: row.query_seconds === null ? null : Number(row.query_seconds),
    state: row.state,
    username: row.username,
    waitEvent: row.wait_event,
    waitType: row.wait_type,
  }));
};
