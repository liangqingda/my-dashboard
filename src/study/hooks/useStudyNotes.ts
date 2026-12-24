import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import { readIndexCache, writeIndexCache } from '@/utils/list-index-cache';
import {
  fetchStudyIndex,
  type StudyCategory,
  type StudyIndex,
  type StudyRecord,
  type StudyScope,
} from '@/utils/study-notes';

/** 页面取数结果：索引里的分类、目录篇顺序与记录，外加加载 / 失败与两种刷新 */
export type UseStudyNotesResult = {
  categories: StudyCategory[];
  /** 层路径 → 这一层目录篇列出的子项先后（列表按「目录顺序」排时读它） */
  orders: Record<string, string[]>;
  records: StudyRecord[];
  loading: boolean;
  error: string | null;
  /** 手动同步：显示 loading */
  refresh: () => void;
  /** 静默同步：页面标题栏的「刷新当前页面」 */
  reload: () => Promise<void>;
};

/** 取数选项 */
type UseStudyNotesOptions = {
  scope: StudyScope;
  /**
   * 程序坞后备路径用：命中列表索引缓存就直接铺状态、不再请求。
   * 页面自己不传——进页面、刷新都直取最新，并把结果回写缓存。
   */
  preferCache?: boolean;
};

const EMPTY_RECORDS: StudyRecord[] = [];
const EMPTY_CATEGORIES: StudyCategory[] = [];
const EMPTY_ORDERS: Record<string, string[]> = {};

/**
 * 读取当前来源的目录索引（分类清单 + 每篇的标题与时间，不含正文）。
 * 首次进入页面时自动读取；refresh 手动同步（显示 loading），reload 静默同步。
 */
export const useStudyNotes = ({
  scope,
  preferCache = false,
}: UseStudyNotesOptions): UseStudyNotesResult => {
  /** 坞窗恢复前先看缓存：一次渲染只读一次，命中就把下面的初始状态直接铺好 */
  const [cached] = useState(() =>
    preferCache ? readIndexCache<StudyIndex>(scope) : undefined,
  );

  const [records, setRecords] = useState<StudyRecord[]>(
    cached?.records ?? EMPTY_RECORDS,
  );
  const [categories, setCategories] = useState<StudyCategory[]>(
    cached?.categories ?? EMPTY_CATEGORIES,
  );
  const [orders, setOrders] = useState<Record<string, string[]>>(
    cached?.orders ?? EMPTY_ORDERS,
  );
  const [loading, setLoading] = useState(cached === undefined);
  const [error, setError] = useState<string | null>(null);

  const pending = useRef<AbortController | null>(null);

  /** 把请求结果落到状态上；请求已过期时直接忽略 */
  const apply = useCallback((index: StudyIndex, signal: AbortSignal) => {
    if (signal.aborted) {
      return;
    }

    writeIndexCache(scope, index);
    setRecords(index.records);
    setCategories(index.categories);
    setOrders(index.orders);
    setError(null);
    setLoading(false);
  }, [scope]);

  /** 记录这次请求失败；被主动取消的请求不算失败 */
  const fail = useCallback((caught: unknown, signal: AbortSignal) => {
    if (signal.aborted) {
      return;
    }

    setError(getErrorMessage(caught, '读取学习笔记失败'));
    setLoading(false);
    throw caught;
  }, []);

  const reload = useCallback(() => {
    pending.current?.abort();

    const controller = new AbortController();
    const { signal } = controller;

    pending.current = controller;

    return fetchStudyIndex(scope, signal).then(
      (index) => apply(index, signal),
      (caught: unknown) => fail(caught, signal),
    );
  }, [apply, fail, scope]);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    reload().catch(() => {
      // 失败原因由页面展示。
    });
  }, [reload]);

  useEffect(() => {
    /** 坞窗命中缓存：状态已在首帧铺好，这里不再发请求 */
    if (cached === undefined) {
      reload().catch(() => {
        // 首次读取失败同样由页面展示。
      });
    }

    return () => pending.current?.abort();
  }, [cached, reload]);

  return { categories, error, loading, orders, records, refresh, reload };
};
