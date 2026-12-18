import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import {
  fetchStudyIndex,
  type StudyCategory,
  type StudyIndex,
  type StudyRecord,
} from '@/utils/study-notes';

/** 页面取数结果：索引里的分类与记录，外加加载 / 失败与两种刷新 */
export type UseStudyNotesResult = {
  categories: StudyCategory[];
  records: StudyRecord[];
  loading: boolean;
  error: string | null;
  /** 手动同步：显示 loading */
  refresh: () => void;
  /** 静默同步：页面标题栏的「刷新当前页面」 */
  reload: () => Promise<void>;
};

const EMPTY_RECORDS: StudyRecord[] = [];
const EMPTY_CATEGORIES: StudyCategory[] = [];

/**
 * 读取 learn-tech 的 `study/` 目录索引（分类清单 + 每篇的标题与时间，不含正文）。
 * 首次进入页面时自动读取；refresh 手动同步（显示 loading），reload 静默同步。
 */
export const useStudyNotes = (): UseStudyNotesResult => {
  const [records, setRecords] = useState<StudyRecord[]>(EMPTY_RECORDS);
  const [categories, setCategories] = useState<StudyCategory[]>(EMPTY_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  /** 把请求结果落到状态上；请求已过期时直接忽略 */
  const apply = useCallback((index: StudyIndex, current: number) => {
    if (requestId.current !== current) {
      return;
    }

    setRecords(index.records);
    setCategories(index.categories);
    setError(null);
    setLoading(false);
  }, []);

  /** 记录这次请求失败；被主动取消的请求不算失败 */
  const fail = useCallback((caught: unknown, current: number) => {
    if (requestId.current !== current) {
      return;
    }

    if (caught instanceof DOMException && caught.name === 'AbortError') {
      return;
    }

    setError(getErrorMessage(caught, '读取学习笔记失败'));
    setLoading(false);
  }, []);

  const refresh = useCallback(() => {
    const current = requestId.current + 1;

    requestId.current = current;

    setLoading(true);
    setError(null);

    fetchStudyIndex()
      .then(
        (index) => apply(index, current),
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* apply / fail 已处理状态，这里只兜住回调自身抛出的异常 */
      });
  }, [apply, fail]);

  const reload = useCallback(async () => {
    const current = requestId.current + 1;

    requestId.current = current;

    try {
      apply(await fetchStudyIndex(), current);
    } catch (caught) {
      fail(caught, current);

      if (caught instanceof DOMException && caught.name === 'AbortError') {
        return;
      }

      throw caught;
    }
  }, [apply, fail]);

  useEffect(() => {
    const current = requestId.current + 1;

    requestId.current = current;

    fetchStudyIndex()
      .then(
        (index) => apply(index, current),
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* 同上：避免未处理的 Promise 拒绝 */
      });

    return () => {
      requestId.current += 1;
    };
  }, [apply, fail]);

  return { categories, error, loading, records, refresh, reload };
};
