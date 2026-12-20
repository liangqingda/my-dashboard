/**
 * Markdown 正文的进程内缓存：全站所有 md 预览（技术方案、技术笔记、英语笔记、公考、文件页）
 * 共用这一份实现。
 *
 * 命中就当作这一篇的正文，打开时**不再补请求**——同一页里反复打开、切页回来再打开、
 * 从程序坞再开一扇都不重复读盘。新鲜度只靠三条兜住：写入后 `ttlMs` 过期、弹窗 header 的
 * 刷新按钮手动重取、写操作（保存 / 归档 / 删除）后由调用方回写或摘除。
 * 不写 localStorage、不进程序坞快照，刷新页面即丢。
 */

/** 缓存的一项：值 + 最后一次写入的时刻（毫秒） */
type CacheEntry<T> = {
  value: T;
  savedAt: number;
};

/** 一份正文缓存：读一项、写一项、摘一项、整份清空 */
export type ContentCache<T> = {
  /** 读一项；没记过、已过期都返回 `undefined`（调用方按「没缓存」走取数） */
  read: (key: string) => T | undefined;
  /** 记一项最新值：重新插入让 key 回到队尾，超上限时丢最久没碰的那项 */
  write: (key: string, value: T) => void;
  /** 摘掉一项：删除 / 归档挪路径后，旧内容不该再被命中 */
  drop: (key: string) => void;
  /** 整份清空 */
  clear: () => void;
};

/** 建缓存的选项：两项都有默认值，页面只覆盖自己那档口径 */
type ContentCacheOptions = {
  /** 最多留几项 */
  limit?: number;
  /** 写入后多久算过期（毫秒） */
  ttlMs?: number;
};

/** 默认容量与有效期：与各笔记页原来的口径一致 */
const DEFAULT_LIMIT = 20;
const DEFAULT_TTL_MS = 10 * 60 * 1000;

/**
 * 建一份正文缓存。每个页面建自己的实例（各自的键空间，互不串味），实现只有这一份。
 */
export const createContentCache = <T>({
  limit = DEFAULT_LIMIT,
  ttlMs = DEFAULT_TTL_MS,
}: ContentCacheOptions = {}): ContentCache<T> => {
  /** `Map` 的插入顺序就是最近一次写入顺序，淘汰取队首即可 */
  const entries = new Map<string, CacheEntry<T>>();

  return {
    read: (key) => {
      const stored = entries.get(key);

      if (stored === undefined) {
        return undefined;
      }

      /* 过期项只在这里判、不当场删：读发生在打开动作里，删数据留给写入时做 */
      if (Date.now() - stored.savedAt > ttlMs) {
        return undefined;
      }

      return stored.value;
    },
    write: (key, value) => {
      entries.delete(key);
      entries.set(key, { value, savedAt: Date.now() });

      while (entries.size > limit) {
        const oldest = entries.keys().next();

        if (oldest.done === true) {
          return;
        }

        entries.delete(oldest.value);
      }
    },
    drop: (key) => {
      entries.delete(key);
    },
    clear: () => {
      entries.clear();
    },
  };
};
