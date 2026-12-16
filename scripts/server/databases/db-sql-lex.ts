/** PostgreSQL 语句的词法处理，供分类与执行计划共用。 */

/**
 * 把注释、字符串、美元引号体抹成占位：只留结构，供关键字判断用。
 *
 * @param sql 原始语句
 * @returns 只剩关键字与标识符的结构文本
 */
export const normalizeSql = (sql: string): string => {
  const chars = sql;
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
  const chars = sql;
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
