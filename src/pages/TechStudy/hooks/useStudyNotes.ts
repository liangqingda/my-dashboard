import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import { readIndexCache, writeIndexCache } from '@/utils/list-index-cache';
import {
  fetchStudyIndex,
  type StudyCategory,
  type StudyIndex,
  type StudyRecord,
} from '@/utils/study-notes';

import { STUDY_STORAGE_SCOPE } from '../constants';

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

/** 取数选项 */
type UseStudyNotesOptions = {
  /**
   * 程序坞后备路径用：命中列表索引缓存就直接铺状态、不再请求。
   * 页面自己不传——进页面、刷新都直取最新，并把结果回写缓存。
   */
  preferCache?: boolean;
};

const EMPTY_RECORDS: StudyRecord[] = [];
const EMPTY_CATEGORIES: StudyCategory[] = [];

/**
 * 读取 learn-tech 的 `study/` 目录索引（分类清单 + 每篇的标题与时间，不含正文）。
 * 首次进入页面时自动读取；refresh 手动同步（显示 loading），reload 静默同步。
 */
export const useStudyNotes = ({
  preferCache = false,
}: UseStudyNotesOptions = {}): UseStudyNotesResult => {
  /** 坞窗恢复前先看缓存：一次渲染只读一次，命中就把下面的初始状态直接铺好 */
  const [cached] = useState(() =>
    preferCache ? readIndexCache<StudyIndex>(STUDY_STORAGE_SCOPE) : undefined,
  );

  const [records, setRecords] = useState<StudyRecord[]>(
    cached?.records ?? EMPTY_RECORDS,
  );
  const [categories, setCategories] = useState<StudyCategory[]>(
    cached?.categories ?? EMPTY_CATEGORIES,
  );
  const [loading, setLoading] = useState(cached === undefined);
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
        (index) => {
          writeIndexCache(STUDY_STORAGE_SCOPE, index);
          apply(index, current);
        },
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
      const index = await fetchStudyIndex();

      writeIndexCache(STUDY_STORAGE_SCOPE, index);
      apply(index, current);
    } catch (caught) {
      fail(caught, current);

      if (caught instanceof DOMException && caught.name === 'AbortError') {
        return;
      }

      throw caught;
    }
  }, [apply, fail]);

  useEffect(() => {
    /** 坞窗命中缓存：状态已在首帧铺好，这里不再发请求 */
    if (cached !== undefined) {
      return undefined;
    }

    const current = requestId.current + 1;

    requestId.current = current;

    fetchStudyIndex()
      .then(
        (index) => {
          writeIndexCache(STUDY_STORAGE_SCOPE, index);
          apply(index, current);
        },
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* 同上：避免未处理的 Promise 拒绝 */
      });

    return () => {
      requestId.current += 1;
    };
  }, [apply, cached, fail]);

  return { categories, error, loading, records, refresh, reload };
};
