/** 分页短期复用目录与计数。写入、刷新或淘汰后，旧请求完成也不能重新填回缓存。 */
const MAX_ENTRIES = 128;
const TTL_MS = 15_000;

type Entry = {
  expires: number;
  value: Promise<unknown>;
};

const entries = new Map<string, Entry>();

export const invalidatePages = (database?: string): void => {
  if (database === undefined) {
    entries.clear();

    return;
  }

  for (const key of entries.keys()) {
    if (key.startsWith(`${JSON.stringify(database)}:`)) {
      entries.delete(key);
    }
  }
};

/** 键包含查询类别与完整参数，翻页和排序不影响总数。 */
export const cachedPageValue = async <Value>(
  database: string,
  parts: readonly unknown[],
  load: () => Promise<Value>,
): Promise<Value> => {
  const key = `${JSON.stringify(database)}:${JSON.stringify(parts)}`;
  const hit = entries.get(key);

  if (hit && hit.expires > Date.now()) {
    return hit.value as Promise<Value>;
  }

  entries.delete(key);

  const oldest = entries.keys().next();

  if (entries.size >= MAX_ENTRIES && !oldest.done) {
    entries.delete(oldest.value);
  }

  const entry = { expires: Date.now() + TTL_MS, value: load() };

  entries.set(key, entry);

  try {
    return await entry.value;
  } catch (error) {
    if (entries.get(key) === entry) {
      entries.delete(key);
    }

    throw error;
  }
};
