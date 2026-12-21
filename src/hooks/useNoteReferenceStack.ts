/**
 * 笔记预览的「引用层栈」：正文双链一层层叠上去，关栈顶回到上一层，而不是退回主预览。
 *
 * 栈骨架（压栈 / 弹栈 / 去重 / 清栈 / 每项正文与加载态）是跨页面公共的；取数、缓存、
 * 失败提示与摘要回灌是各页面口径，通过注入函数接入，公共件不出现某一页的字段与文案。
 *
 * 栈底之外每一层对应一扇 standalone 预览弹窗：`open` 压栈，`closeTop` 弹栈，
 * 主预览关闭时 `closeAll` 把整份引用栈一并清掉。
 */

import { useCallback, useRef, useState } from 'react';

/** 引用栈里的一层：一篇记录 + 它已取回的正文体与渲染字符串 */
export type ReferenceStackEntry<T, TBody> = {
  /** 这一层打开的记录 */
  record: T;
  /** 取回的正文体；还在取时为 null */
  body: TBody | null;
  /** 渲染用的正文字符串；未取到 / 失败时为 null */
  content: string | null;
  /** 正文是否还在取 */
  loading: boolean;
};

/** 栈 hook 入参：取数与缓存策略由调用方注入 */
export type UseNoteReferenceStackOptions<T, TBody> = {
  /** 记录唯一标识：栈内去重与回写定位用 */
  identify: (record: T) => string;
  /** 同步读缓存：命中直接上屏，不再发请求 */
  readCache: (record: T) => TBody | undefined;
  /** 正文取回后写缓存 */
  writeCache: (record: T, body: TBody) => void;
  /** 缓存未命中时异步取正文体 */
  fetchBody: (record: T) => Promise<TBody>;
  /** 从正文体取渲染字符串 */
  toContent: (body: TBody) => string;
  /** 正文体回来后的副作用（如英语页把摘要回灌列表），可选 */
  onBody?: (record: T, body: TBody) => void;
  /** 取正文失败回调：失败口径各页面自定（提示 / 置失败正文 / 关栈顶） */
  onError?: (record: T, error: unknown) => void;
  /** 失败时写入正文位的兜底文案；不给就留 null */
  failureContent?: (record: T, error: unknown) => string;
};

/**
 * 维护一扇主预览之上的引用层栈。
 *
 * @returns 栈内各层、栈顶层与压栈 / 弹栈 / 清栈 / 重取栈顶动作
 */
export const useNoteReferenceStack = <T, TBody>({
  identify,
  readCache,
  writeCache,
  fetchBody,
  toContent,
  onBody,
  onError,
  failureContent,
}: UseNoteReferenceStackOptions<T, TBody>): UseNoteReferenceStackResult<T, TBody> => {
  const [entries, setEntries] = useState<ReferenceStackEntry<T, TBody>[]>([]);
  /** 每项独立的请求序号：晚到的旧响应不盖住已刷新 / 已弹走的那一层 */
  const seqMap = useRef(new Map<string, number>());

  const patchEntry = useCallback(
    (id: string, patch: Partial<Omit<ReferenceStackEntry<T, TBody>, 'record'>>) => {
      setEntries((prev) =>
        prev.map((entry) =>
          identify(entry.record) === id ? { ...entry, ...patch } : entry,
        ),
      );
    },
    [identify],
  );

  const load = useCallback(
    async (record: T) => {
      const id = identify(record);
      const seq = (seqMap.current.get(id) ?? 0) + 1;

      seqMap.current.set(id, seq);

      const cached = readCache(record);

      if (cached !== undefined) {
        patchEntry(id, {
          body: cached,
          content: toContent(cached),
          loading: false,
        });
        onBody?.(record, cached);

        return;
      }

      try {
        const body = await fetchBody(record);

        /* 期间这一层已被弹走 / 清栈 / 刷新过：迟到响应不再回写 */
        if (seq !== seqMap.current.get(id)) {
          return;
        }

        writeCache(record, body);
        patchEntry(id, { body, content: toContent(body), loading: false });
        onBody?.(record, body);
      } catch (error) {
        if (seq !== seqMap.current.get(id)) {
          return;
        }

        patchEntry(id, {
          content: failureContent?.(record, error) ?? null,
          loading: false,
        });
        onError?.(record, error);
      }
    },
    [
      identify,
      readCache,
      writeCache,
      fetchBody,
      toContent,
      onBody,
      onError,
      failureContent,
      patchEntry,
    ],
  );

  /** 压栈打开一篇：栈里已有同一条就不重复压，留在原层级 */
  const open = useCallback(
    (record: T) => {
      const id = identify(record);

      setEntries((prev) => {
        if (prev.some((entry) => identify(entry.record) === id)) {
          return prev;
        }

        return [...prev, { record, body: null, content: null, loading: true }];
      });

      void load(record);
    },
    [identify, load],
  );

  /** 弹出栈顶：回到上一层 */
  const closeTop = useCallback(() => {
    setEntries((prev) => {
      if (prev.length === 0) {
        return prev;
      }

      const top = prev[prev.length - 1];

      seqMap.current.delete(identify(top.record));

      return prev.slice(0, -1);
    });
  }, [identify]);

  /** 清空整份引用栈：主预览关闭时调用，不留下悬空的引用层 */
  const closeAll = useCallback(() => {
    seqMap.current.clear();
    setEntries([]);
  }, []);

  /** 重取栈顶这一篇的正文：只重读一次盘，不写库 */
  const refreshTop = useCallback(async () => {
    if (entries.length === 0) {
      return;
    }

    await load(entries[entries.length - 1].record);
  }, [entries, load]);

  const top: ReferenceStackEntry<T, TBody> | undefined =
    entries[entries.length - 1];

  return {
    entries,
    top,
    open,
    closeTop,
    closeAll,
    refreshTop,
  };
};

/** 引用层栈 hook 暴露的状态与动作 */
export type UseNoteReferenceStackResult<T, TBody> = {
  /** 栈内各层，栈底在前、栈顶在后 */
  entries: ReferenceStackEntry<T, TBody>[];
  /** 栈顶层；栈空时为 undefined */
  top: ReferenceStackEntry<T, TBody> | undefined;
  /** 压栈打开一篇：栈里已有同一条就不重复压 */
  open: (record: T) => void;
  /** 弹出栈顶，回到上一层 */
  closeTop: () => void;
  /** 清空整份引用栈 */
  closeAll: () => void;
  /** 重取栈顶这一篇的正文 */
  refreshTop: () => Promise<void>;
};
