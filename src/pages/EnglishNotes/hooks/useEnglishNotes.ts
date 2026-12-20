import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import { readIndexCache, writeIndexCache } from '@/utils/list-index-cache';

import { NOTES_STORAGE_SCOPE } from '../constants';
import type {
  NoteCategory,
  NoteSummary,
  UseEnglishNotesResult,
} from '../types';
import { fetchEnglishNotes } from '../utils/notes-api';

const EMPTY_NOTES: NoteSummary[] = [];
const EMPTY_CATEGORIES: NoteCategory[] = [];

/** 列表快照：页面与坞窗都读这一份形状 */
type EnglishNotesSnapshot = Awaited<ReturnType<typeof fetchEnglishNotes>>;

/** 取数选项 */
type UseEnglishNotesOptions = {
  /**
   * 程序坞后备路径用：命中列表索引缓存就直接铺状态、不再请求。
   * 页面自己不传——进页面、刷新都直取最新，并把结果回写缓存。
   */
  preferCache?: boolean;
};

/**
 * 读取 learn-english 仓库 notes 下的全部笔记摘要（不含正文）。
 * 首次进入页面时自动读取；refresh 手动同步（显示 loading），
 * reload 静默同步，供侧边栏刷新。
 */
export const useEnglishNotes = ({
  preferCache = false,
}: UseEnglishNotesOptions = {}): UseEnglishNotesResult => {
  /** 坞窗恢复前先看缓存：一次渲染只读一次，命中就把下面的初始状态直接铺好 */
  const [cached] = useState(() =>
    preferCache
      ? readIndexCache<EnglishNotesSnapshot>(NOTES_STORAGE_SCOPE)
      : undefined,
  );

  const [notes, setNotes] = useState<NoteSummary[]>(
    cached?.notes ?? EMPTY_NOTES,
  );
  const [categories, setCategories] = useState<NoteCategory[]>(
    cached?.categories ?? EMPTY_CATEGORIES,
  );
  const [loading, setLoading] = useState(cached === undefined);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  /** 把请求结果落到状态上；请求已过期时直接忽略。 */
  const apply = useCallback(
    (
      snapshot: Awaited<ReturnType<typeof fetchEnglishNotes>>,
      current: number,
    ) => {
      if (requestId.current !== current) {
        return;
      }

      setNotes(snapshot.notes);
      setCategories(snapshot.categories);
      setError(null);
      setLoading(false);
    },
    [],
  );

  /** 记录这次请求失败；被主动取消的请求不算失败。 */
  const fail = useCallback((caught: unknown, current: number) => {
    if (requestId.current !== current) {
      return;
    }

    if (caught instanceof DOMException && caught.name === 'AbortError') {
      return;
    }

    setError(getErrorMessage(caught, '读取笔记失败'));
    setLoading(false);
  }, []);

  const refresh = useCallback(() => {
    const current = requestId.current + 1;

    requestId.current = current;

    setLoading(true);
    setError(null);

    fetchEnglishNotes()
      .then(
        (snapshot) => {
          writeIndexCache(NOTES_STORAGE_SCOPE, snapshot);
          apply(snapshot, current);
        },
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* apply / fail 已处理状态，这里只兜住回调自身抛出的异常。 */
      });
  }, [apply, fail]);

  /**
   * 静默重新读取：不切换 loading，供页面刷新订阅。失败先记进页面错误条，再 rethrow
   * 让 `onPageRefresh` 的发起方弹出「刷新失败」；被主动取消的 AbortError 不算失败。
   */
  const reload = useCallback(async () => {
    const current = requestId.current + 1;

    requestId.current = current;

    try {
      const snapshot = await fetchEnglishNotes();

      writeIndexCache(NOTES_STORAGE_SCOPE, snapshot);
      apply(snapshot, current);
    } catch (caught) {
      fail(caught, current);

      if (caught instanceof DOMException && caught.name === 'AbortError') {
        return;
      }

      throw caught;
    }
  }, [apply, fail]);

  /** 单篇摘要更新：保存或刷新单篇后只替换这一条，不整页重拉。 */
  const applySummary = useCallback((summary: NoteSummary) => {
    setNotes((current) =>
      current.some((item) => item.name === summary.name)
        ? current.map((item) => (item.name === summary.name ? summary : item))
        : [summary, ...current],
    );
  }, []);

  /**
   * 一篇被删掉了：直接从列表里摘掉。
   * 不必整页重拉——列表已经知道这篇不在了，重拉只会换回同一份结果再闪一下 loading。
   */
  const removeSummary = useCallback((name: string) => {
    setNotes((current) => current.filter((item) => item.name !== name));
  }, []);

  useEffect(() => {
    /* 坞窗命中索引缓存：这一份就够定位要恢复的那一篇，不再为开窗重扫一遍仓库 */
    if (cached !== undefined) {
      return undefined;
    }

    const controller = new AbortController();
    const current = requestId.current + 1;

    requestId.current = current;

    fetchEnglishNotes(controller.signal)
      .then(
        (snapshot) => {
          writeIndexCache(NOTES_STORAGE_SCOPE, snapshot);
          apply(snapshot, current);
        },
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* 同上：避免未处理的 Promise 拒绝。 */
      });

    return () => {
      controller.abort();
      requestId.current += 1;
    };
  }, [apply, cached, fail]);

  return {
    applySummary,
    categories,
    error,
    loading,
    notes,
    refresh,
    reload,
    removeSummary,
  };
};
