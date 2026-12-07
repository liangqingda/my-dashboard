import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import {
  fetchTechIndex,
  type TechNotesIndex,
  type TechRecord,
} from '@/utils/tech-notes';

import type { TechCategory, UseTechRecordsResult } from '../types';

const EMPTY_RECORDS: TechRecord[] = [];
const EMPTY_CATEGORIES: TechCategory[] = [];

/**
 * 读取 learn-tech 索引（分类清单 + 每条记录的摘要）。
 * 首次进入页面时自动读取；refresh 手动同步（显示 loading），
 * reload 静默同步，供页面标题栏的「刷新当前页面」。
 */
export const useTechRecords = (): UseTechRecordsResult => {
  const [records, setRecords] = useState<TechRecord[]>(EMPTY_RECORDS);
  const [categories, setCategories] = useState<TechCategory[]>(
    EMPTY_CATEGORIES,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  /** 把请求结果落到状态上；请求已过期时直接忽略。 */
  const apply = useCallback(
    (index: TechNotesIndex, current: number) => {
      if (requestId.current !== current) {
        return;
      }

      setRecords(index.records);
      setCategories(index.categories);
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

    setError(getErrorMessage(caught, '读取技术知识库失败'));
    setLoading(false);
  }, []);

  const refresh = useCallback(() => {
    const current = requestId.current + 1;

    requestId.current = current;

    setLoading(true);
    setError(null);

    fetchTechIndex()
      .then(
        (index) => apply(index, current),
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
      apply(await fetchTechIndex(), current);
    } catch (caught) {
      fail(caught, current);

      if (caught instanceof DOMException && caught.name === 'AbortError') {
        return;
      }

      throw caught;
    }
  }, [apply, fail]);

  /** 复习动作成功后：接口回包就是最新索引，直接整体替换，不再多请求一次。 */
  const applyIndex = useCallback((index: TechNotesIndex) => {
    setRecords(index.records);
    setCategories(index.categories);
    setError(null);
  }, []);

  useEffect(() => {
    const current = requestId.current + 1;

    requestId.current = current;

    fetchTechIndex()
      .then(
        (index) => apply(index, current),
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* 同上：避免未处理的 Promise 拒绝。 */
      });

    return () => {
      requestId.current += 1;
    };
  }, [apply, fail]);

  return {
    applyIndex,
    categories,
    error,
    loading,
    records,
    refresh,
    reload,
  };
};
