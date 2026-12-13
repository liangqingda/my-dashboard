/**
 * 实例健康视图：表统计、没用上的索引、锁等待、扩展清单。
 *
 * 全部只读，跑在 `pg_stat_*` 与 `pg_locks` 上；给「运维」页签用，回答的是
 * 「哪个表在疯扫」「哪条索引白建了」「谁在等锁」这类本机调优最常问的三件事。
 */

import { queryRows } from './db-pool.ts';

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

/** 表统计查询的一行 */
type TableRow = {
  schema: string;
  name: string;
  live_tuples: string;
  dead_tuples: string;
  seq_scans: string;
  index_scans: string;
  last_vacuum: string | null;
  size_bytes: string;
  size_pretty: string;
};

/** 索引查询的一行 */
type IndexRow = {
  schema: string;
  table: string;
  name: string;
  size_pretty: string;
};

/** 锁查询的一行 */
type LockRow = {
  pid: number;
  username: string | null;
  database: string | null;
  lock_type: string;
  relation: string | null;
  mode: string;
  granted: boolean;
  seconds: string | null;
  query: string | null;
};

/** 库级统计的一行 */
type StatRow = {
  size_pretty: string;
  blocks_hit: string;
  blocks_read: string;
  commits: string;
  rollbacks: string;
  deadlocks: string;
  temp_pretty: string;
};

/** 表统计：按死行与顺序扫描排，最该看的两类排在最前 */
const TABLE_SQL = `select schemaname as schema,
                         relname as name,
                         n_live_tup::bigint as live_tuples,
                         n_dead_tup::bigint as dead_tuples,
                         seq_scan::bigint as seq_scans,
                         coalesce(idx_scan, 0)::bigint as index_scans,
                         to_char(greatest(last_autovacuum, last_vacuum), 'MM-DD HH24:MI') as last_vacuum,
                         pg_total_relation_size(relid)::bigint as size_bytes,
                         pg_size_pretty(pg_total_relation_size(relid)) as size_pretty
                    from pg_stat_user_tables
                   order by n_dead_tup desc, seq_scan desc
                   limit 30`;

/** 没用上的索引：主键与唯一约束的索引不在此列（它们还要承担约束） */
const UNUSED_INDEX_SQL = `select s.schemaname as schema,
                                 s.relname as table,
                                 s.indexrelname as name,
                                 pg_size_pretty(pg_relation_size(s.indexrelid)) as size_pretty
                            from pg_stat_user_indexes s
                            join pg_index i on i.indexrelid = s.indexrelid
                           where s.idx_scan = 0
                             and not i.indisprimary
                             and not i.indisunique
                           order by pg_relation_size(s.indexrelid) desc
                           limit 20`;

/** 锁：先给未获得的（正在等），再按 pid 排 */
const LOCK_SQL = `select l.pid,
                         a.usename as username,
                         a.datname as database,
                         l.locktype as lock_type,
                         case when l.relation is not null
                              then l.relation::regclass::text
                         end as relation,
                         l.mode,
                         l.granted,
                         extract(epoch from (now() - a.query_start))::bigint as seconds,
                         left(a.query, 300) as query
                    from pg_locks l
                    join pg_stat_activity a on a.pid = l.pid
                   where l.locktype in ('relation', 'tuple', 'transactionid', 'advisory')
                   order by l.granted, l.pid
                   limit 100`;

/**
 * 读一个库的健康快照。
 *
 * @param database 库名
 * @returns 表统计 / 未使用索引 / 锁 / 扩展
 */
export const readHealth = async (database: string): Promise<DbHealth> => {
  const [tables, unusedIndexes, locks, stats, installed, available] =
    await Promise.all([
      queryRows<TableRow>(database, TABLE_SQL),
      queryRows<IndexRow>(database, UNUSED_INDEX_SQL),
      queryRows<LockRow>(database, LOCK_SQL),
      queryRows<StatRow>(
        database,
        `select pg_size_pretty(pg_database_size(current_database())) as size_pretty,
                coalesce(blks_hit, 0)::bigint as blocks_hit,
                coalesce(blks_read, 0)::bigint as blocks_read,
                xact_commit::bigint as commits,
                xact_rollback::bigint as rollbacks,
                deadlocks::bigint as deadlocks,
                pg_size_pretty(temp_bytes) as temp_pretty
           from pg_stat_database
          where datname = current_database()`,
      ),
      queryRows<{ name: string }>(
        database,
        'select extname as name from pg_extension order by 1',
      ),
      queryRows<{ name: string }>(
        database,
        `select name
           from pg_available_extensions
          where installed_version is null
          order by name`,
      ),
    ]);

  const stat = stats[0];
  const hit = Number(stat?.blocks_hit ?? 0);
  const read = Number(stat?.blocks_read ?? 0);

  return {
    availableExtensions: available.map((row) => row.name),
    cacheHitRate: hit + read === 0 ? 1 : hit / (hit + read),
    commits: Number(stat?.commits ?? 0),
    database,
    deadlocks: Number(stat?.deadlocks ?? 0),
    installedExtensions: installed.map((row) => row.name),
    locks: locks.map((row) => ({
      database: row.database,
      granted: row.granted,
      lockType: row.lock_type,
      mode: row.mode,
      pid: row.pid,
      query: row.query,
      relation: row.relation,
      seconds: row.seconds === null ? null : Number(row.seconds),
      username: row.username,
    })),
    rollbacks: Number(stat?.rollbacks ?? 0),
    sizePretty: stat?.size_pretty ?? '—',
    tables: tables.map((row) => ({
      deadTuples: Number(row.dead_tuples),
      indexScans: Number(row.index_scans),
      lastVacuum: row.last_vacuum,
      liveTuples: Number(row.live_tuples),
      name: row.name,
      schema: row.schema,
      seqScans: Number(row.seq_scans),
      sizeBytes: Number(row.size_bytes),
      sizePretty: row.size_pretty,
    })),
    tempPretty: stat?.temp_pretty ?? '0 bytes',
    unusedIndexes: unusedIndexes.map((row) => ({
      name: row.name,
      schema: row.schema,
      sizePretty: row.size_pretty,
      table: row.table,
    })),
  };
};
