/**
 * 路径类关键词的归一化：列表摘要里存的相对路径口径不一——
 * 英语 / 公考可能相对 `notes/` 目录（`grammar/xxx.md`），也可能带仓库根前缀
 * （`notes/grammar/xxx.md`）；用户贴的通常是完整仓库相对路径。比较前先把两边的
 * 前缀剥到同一口径，子串匹配就不受「谁带 `notes/` 前缀」影响。
 */

/** 笔记目录前缀：仓库根 → notes/ 这一层 */
const NOTES_DIR_PREFIX = 'notes/';

/** 剥掉路径开头的 `notes/`（以及前导的 `./` / 斜杠），统一成相对笔记目录的写法 */
export const normalizeSearchPath = (path: string): string => {
  let normalized = path.trim().toLowerCase();

  normalized = normalized.replace(/^[./]+/u, '');

  if (normalized.startsWith(NOTES_DIR_PREFIX)) {
    normalized = normalized.slice(NOTES_DIR_PREFIX.length);
  }

  return normalized;
};

/**
 * 路径类关键词是否命中。
 *
 * 查询不含斜杠时按普通子串比（路径只是又一个可被搜到的字段）；查询带斜杠时才走
 * 剥前缀归一化，两侧任一侧包含另一侧即算，大小写不敏感。
 */
export const pathMatchesQuery = (
  storedPath: string,
  rawQuery: string,
): boolean => {
  const query = normalizeSearchPath(rawQuery);

  if (query === '') {
    return true;
  }

  const stored = normalizeSearchPath(storedPath);

  if (!query.includes('/')) {
    return stored.includes(query);
  }

  return stored.includes(query) || query.includes(stored);
};
