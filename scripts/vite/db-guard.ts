/**
 * SQL 语句分类与危险判定：页面三档（浏览 / 编辑 / 管理）与执行前的确认都读这一份。
 *
 * 分类不靠整条正则去猜关键字，而是先把注释、字符串、美元引号体抹掉，再按「第一个词 +
 * 少数几条结构判断」认语句类型：`WITH x AS (DELETE …)` 这种写法第一词是 WITH，抹掉字符串后
 * 仍能在正文里认出 DELETE；`EXPLAIN ANALYZE insert …` 会真的写库，所以按内层语句分类。
 *
 * 只认 PG 的语法口径。认不出的语句一律按 `admin`（最高档）处理：宁可多要一次确认，
 * 不让一条没认出来的写语句从浏览档混过去。
 */

import { withCode } from './http-error.ts';

/** 语句大类：读 / 写数据 / 改结构 / 运维与会话 */
export type SqlKind = 'read' | 'write' | 'ddl' | 'admin';
/** 一条语句的分类结果 */
export type ClassifiedStatement = {
  /** 原始语句（去掉首尾空白与结尾分号） */
  text: string;
  /** 大类 */
  kind: SqlKind;
  /** 危险点：「删除整表」「没有 WHERE 的更新」这类，空数组表示常规操作 */
  danger: string[];
  /** 不能放进事务块、必须裸跑（VACUUM、CREATE INDEX CONCURRENTLY、CREATE DATABASE…） */
  bare: boolean;
  /** 执行前要手打的确认短语；不危险时为空串 */
  confirmPhrase: string;
};

/** 一次提交的整体计划 */
export type SqlPlan = {
  /** 最严重的那一档（浏览档只放行 `read`） */
  kind: SqlKind;
  /** 逐条分类 */
  statements: ClassifiedStatement[];
  /** 是否有任意一条要确认 */
  requiresConfirm: boolean;
  /** 要手打的短语（多条形如 `a, b`） */
  confirmPhrase: string;
  /** 是否有任意一条要裸跑 */
  bare: boolean;
};

/** 档位从轻到重：整体严重度取最大值 */
const KIND_ORDER: SqlKind[] = ['read', 'write', 'ddl', 'admin'];

/** 只读语句的第一个词 */
const READ_HEADS = new Set(['select', 'table', 'values', 'show', 'describe']);

/** 直接写数据 */
const WRITE_HEADS = new Set(['insert', 'update', 'delete', 'merge']);

/** 改结构 */
const DDL_HEADS = new Set([
  'create',
  'alter',
  'drop',
  'comment',
  'grant',
  'revoke',
  'truncate',
  'import',
  'security',
  'reassign',
]);

/** 运维类：不改数据但会动实例 / 存储 / 会话 */
const ADMIN_HEADS = new Set([
  'vacuum',
  'analyze',
  'reindex',
  'cluster',
  'checkpoint',
  'refresh',
  'copy',
  'set',
  'reset',
  'listen',
  'unlisten',
  'notify',
  'load',
  'lock',
  'discard',
  'prepare',
  'execute',
  'deallocate',
  'declare',
  'fetch',
  'move',
  'close',
]);

/** 有副作用的函数：写成 SELECT 也是运维动作（切 WAL、终止别人会话这类） */
const SIDE_EFFECT_FUNCTIONS = [
  'pg_terminate_backend',
  'pg_cancel_backend',
  'pg_reload_conf',
  'pg_switch_wal',
  'pg_create_restore_point',
  'pg_promote',
  'pg_drop_replication_slot',
  'pg_create_physical_replication_slot',
  'setval',
  'lo_import',
  'lo_export',
  'lo_unlink',
  'dblink_exec',
];

/** 事务控制由页面统一管：手写 BEGIN / COMMIT 会和外壳包的那一层打架 */
const TRANSACTION_HEADS = new Set([
  'begin',
  'start',
  'commit',
  'end',
  'rollback',
  'abort',
  'savepoint',
  'release',
]);

/** 必须裸跑的语句前缀（放进事务块会被数据库直接拒绝） */
const BARE_PATTERNS: RegExp[] = [
  /^vacuum\b/u,
  /^create\s+(unique\s+)?index\s+concurrently\b/u,
  /^drop\s+index\s+concurrently\b/u,
  /^reindex\b[\s\S]*\bconcurrently\b/u,
  /^create\s+database\b/u,
  /^drop\s+database\b/u,
  /^create\s+tablespace\b/u,
  /^drop\s+tablespace\b/u,
  /^alter\s+system\b/u,
  /^checkpoint\b/u,
];

/** 第一个词 */
const headOf = (normalized: string): string =>
  normalized.match(/^[a-z]+/u)?.[0] ?? '';

/**
 * 把注释、字符串、美元引号体抹成占位：只留结构，供关键字判断用。
 *
 * @param sql 原始语句
 * @returns 只剩关键字与标识符的结构文本
 */
const normalize = (sql: string): string => {
  const chars = [...sql];
  let out = '';
  let index = 0;

  while (index < chars.length) {
    const char = chars[index] ?? '';
    const next = chars[index + 1] ?? '';

    if (char === '-' && next === '-') {
      while (index < chars.length && chars[index] !== '\n') index += 1;
      out += ' ';
      continue;
    }

    if (char === '/' && next === '*') {
      index += 2;

      while (index < chars.length) {
        if (chars[index] === '*' && chars[index + 1] === '/') {
          index += 2;
          break;
        }

        index += 1;
      }

      out += ' ';
      continue;
    }

    if (char === "'") {
      index += 1;

      while (index < chars.length) {
        if (chars[index] === "'" && chars[index + 1] === "'") {
          index += 2;
          continue;
        }

        if (chars[index] === "'") {
          index += 1;
          break;
        }

        index += 1;
      }

      out += "''";
      continue;
    }

    if (char === '$') {
      const tag = sql.slice(index).match(/^\$[a-zA-Z_]*\$/u)?.[0];

      if (tag) {
        const end = sql.indexOf(tag, index + tag.length);

        if (end !== -1) {
          index = end + tag.length;
          out += ' ';
          continue;
        }
      }
    }

    out += char;
    index += 1;
  }

  return out.toLowerCase().replace(/\s+/gu, ' ').trim();
};

/**
 * 按顶层分号切语句：字符串 / 注释 / 美元体里的分号不算。
 *
 * @param sql 原始输入
 * @returns 去空白后的语句列表
 */
export const splitStatements = (sql: string): string[] => {
  const chars = [...sql];
  const statements: string[] = [];
  let buffer = '';
  let index = 0;

  const flush = () => {
    const text = buffer.trim().replace(/;+$/u, '').trim();

    if (text) {
      statements.push(text);
    }

    buffer = '';
  };

  while (index < chars.length) {
    const char = chars[index] ?? '';
    const next = chars[index + 1] ?? '';

    if (char === '-' && next === '-') {
      while (index < chars.length && chars[index] !== '\n') {
        buffer += chars[index];
        index += 1;
      }

      continue;
    }

    if (char === '/' && next === '*') {
      while (index < chars.length) {
        buffer += chars[index];

        if (chars[index] === '*' && chars[index + 1] === '/') {
          buffer += '/';
          index += 2;
          break;
        }

        index += 1;
      }

      continue;
    }

    if (char === "'" || char === '"') {
      const quote = char;

      buffer += char;
      index += 1;

      while (index < chars.length) {
        buffer += chars[index];

        if (chars[index] === quote && chars[index + 1] === quote) {
          buffer += chars[index + 1];
          index += 2;
          continue;
        }

        if (chars[index] === quote) {
          index += 1;
          break;
        }

        index += 1;
      }

      continue;
    }

    if (char === '$') {
      const tag = sql.slice(index).match(/^\$[a-zA-Z_]*\$/u)?.[0];

      if (tag) {
        const end = sql.indexOf(tag, index + tag.length);

        if (end !== -1) {
          buffer += sql.slice(index, end + tag.length);
          index = end + tag.length;
          continue;
        }
      }
    }

    if (char === ';') {
      flush();
      index += 1;
      continue;
    }

    buffer += char;
    index += 1;
  }

  flush();

  return statements;
};

/** 从对象名里取最后一段：`public.users` → `users`，确认短语按表名给 */
const lastSegment = (raw: string): string => {
  const match = raw.match(/([a-zA-Z_][\w$]*)\s*$/u);

  return match?.[1] ?? raw.trim();
};

/** 判断是否带顶层 WHERE：抹掉字符串后按词边界找 */
const hasWhere = (normalized: string): boolean => /\bwhere\b/u.test(normalized);

/** 危险点与确认短语：按语句类型逐档判 */
const judgeDanger = (
  normalized: string,
  head: string,
): { danger: string[]; confirmPhrase: string } => {
  const danger: string[] = [];
  let phrase = '';

  if (head === 'drop') {
    if (/^drop\s+database\b/u.test(normalized)) {
      danger.push('删除整个数据库');
    } else if (/^drop\s+schema\b/u.test(normalized)) {
      danger.push('删除整个 schema 及其对象');
    } else if (/^drop\s+table\b/u.test(normalized)) {
      danger.push('删除整张表与数据');
    } else if (/^drop\s+owned\b/u.test(normalized)) {
      danger.push('删除该角色拥有的全部对象');
    }

    const target = normalized
      .replace(/^drop\s+(database|schema|table|owned|view|materialized\s+view|index|sequence|function|type|extension|role|user|trigger|policy|column)\s+/u, '')
      .replace(/\b(if\s+exists|cascade|restrict|concurrently)\b/gu, '')
      .trim();

    phrase = lastSegment(target);
  }

  if (head === 'truncate') {
    danger.push('清空整张表');

    phrase = lastSegment(
      normalized
        .replace(/^truncate\s+(table\s+)?/u, '')
        .replace(/\b(restart\s+identity|cascade|restrict|continue\s+identity)\b/gu, ''),
    );
  }

  if (head === 'alter') {
    if (/^alter\s+system\b/u.test(normalized)) {
      danger.push('修改实例级参数（ALTER SYSTEM）');
    }

    if (/\bdrop\s+column\b/u.test(normalized)) {
      danger.push('删除列及其数据');
    }

    if (/\bdrop\s+constraint\b/u.test(normalized)) {
      danger.push('删除约束');
    }
  }

  if (head === 'update' || head === 'delete') {
    if (!hasWhere(normalized)) {
      danger.push(head === 'update' ? '没有 WHERE 的更新（改全表）' : '没有 WHERE 的删除（清空全表）');
    }

    const table = normalized
      .replace(/^(update|delete\s+from)\s+/u, '')
      .replace(/\s+set\s+[\s\S]*$/u, '')
      .trim();

    phrase = lastSegment(table);
  }

  if (head === 'insert') {
    const table = normalized
      .replace(/^insert\s+into\s+/u, '')
      .replace(/\s*\([\s\S]*$/u, '')
      .trim();

    phrase = lastSegment(table);
  }

  return { confirmPhrase: danger.length > 0 ? phrase : '', danger };
};

/**
 * 分类一条语句。
 *
 * @param raw 单条语句（不含结尾分号）
 * @returns 大类、危险点、是否裸跑与确认短语
 */
export const classifyStatement = (raw: string): ClassifiedStatement => {
  const text = raw.trim().replace(/;+$/u, '').trim();
  const normalized = normalize(text);
  const head = headOf(normalized);

  if (TRANSACTION_HEADS.has(head)) {
    throw withCode(
      '事务由页面统一管理：去掉 BEGIN / COMMIT，多条语句会包在同一个事务里',
      'EINVAL',
    );
  }

  // EXPLAIN 不执行语句；EXPLAIN ANALYZE 会真的跑，所以按内层语句分类
  if (head === 'explain') {
    const analyzed = /\banalyze\b/u.test(normalized);

    if (!analyzed) {
      return { bare: false, confirmPhrase: '', danger: [], kind: 'read', text };
    }

    const inner = classifyStatement(
      normalized.replace(/^explain\s*(\([^)]*\)\s*)?/u, ''),
    );

    return { ...inner, bare: false, text };
  }

  if (head === 'with') {
    const writes = /\b(insert|update|delete|merge)\b/u.test(normalized);

    if (!writes) {
      return { bare: false, confirmPhrase: '', danger: [], kind: 'read', text };
    }

    return {
      bare: false,
      confirmPhrase: '',
      danger: hasWhere(normalized)
        ? []
        : ['CTE 里没有 WHERE 的写操作（改全表）'],
      kind: 'write',
      text,
    };
  }

  let kind: SqlKind = 'admin';

  if (READ_HEADS.has(head)) {
    kind = SIDE_EFFECT_FUNCTIONS.some((name) => normalized.includes(`${name}(`))
      ? 'admin'
      : 'read';
  } else if (WRITE_HEADS.has(head)) {
    kind = 'write';
  } else if (DDL_HEADS.has(head)) {
    kind = 'ddl';
  } else if (ADMIN_HEADS.has(head)) {
    kind = 'admin';
  }

  // SELECT … INTO 会建表，按改结构算
  if (kind === 'read' && /\binto\b/u.test(normalized)) {
    kind = 'ddl';
  }

  const bare = BARE_PATTERNS.some((pattern) => pattern.test(normalized));
  const { danger, confirmPhrase } = judgeDanger(normalized, head);

  return {
    bare,
    confirmPhrase: kind === 'read' ? '' : confirmPhrase,
    danger: kind === 'read' ? [] : danger,
    kind,
    text,
  };
};

/**
 * 把一段输入拆成语句并逐条分类，汇总成整体计划。
 *
 * @param sql 用户输入（可以多条，用分号分隔）
 * @returns 整体计划；空输入按请求不合法报错
 */
export const classifySql = (sql: string): SqlPlan => {
  const statements = splitStatements(sql).map(classifyStatement);

  if (statements.length === 0) {
    throw withCode('SQL 不能为空', 'EINVAL');
  }

  const kind = statements.reduce<SqlKind>(
    (worst, statement) =>
      KIND_ORDER.indexOf(statement.kind) > KIND_ORDER.indexOf(worst)
        ? statement.kind
        : worst,
    'read',
  );

  const phrases = statements
    .map((statement) => statement.confirmPhrase)
    .filter(Boolean);

  return {
    bare: statements.some((statement) => statement.bare),
    confirmPhrase: [...new Set(phrases)].join(', '),
    kind,
    requiresConfirm: statements.some((statement) => statement.danger.length > 0),
    statements,
  };
};
