/**
 * 读取公考快照（分类清单 + 全部条目摘要，不含正文）。
 *
 * 首次进入页面时自动读取；refresh 手动同步（显示 loading），
 * reload 静默同步，供页面标题栏的「刷新当前页面」。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import type {
  GovJobCategory,
  GovJobItem,
  UseGovJobNotesResult,
} from '../types';
import { fetchGovJobNotes } from '../utils/notes-api';

const EMPTY_ITEMS: GovJobItem[] = [];
const EMPTY_CATEGORIES: GovJobCategory[] = [];

export const useGovJobNotes = (): UseGovJobNotesResult => {
  const [items, setItems] = useState<GovJobItem[]>(EMPTY_ITEMS);
  const [categories, setCategories] = useState<GovJobCategory[]>(EMPTY_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  /** 把请求结果落到状态上；请求已过期时直接忽略 */
  const apply = useCallback(
    (snapshot: { categories: GovJobCategory[]; items: GovJobItem[] }, current: number) => {
      if (requestId.current !== current) {
        return;
      }

      setItems(snapshot.items);
      setCategories(snapshot.categories);
      setError(null);
      setLoading(false);
    },
    [],
  );

  /** 记录失败；被主动取消的请求不算失败 */
  const fail = useCallback((caught: unknown, current: number) => {
    if (requestId.current !== current) {
      return;
    }

    if (caught instanceof DOMException && caught.name === 'AbortError') {
      return;
    }

    setError(getErrorMessage(caught, '读取公考笔记失败'));
    setLoading(false);
  }, []);

  const refresh = useCallback(() => {
    const current = requestId.current + 1;

    requestId.current = current;

    setLoading(true);
    setError(null);

    fetchGovJobNotes()
      .then(
        (snapshot) => apply(snapshot, current),
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* apply / fail 已处理状态，这里只兜住回调自身抛出的异常。 */
      });
  }, [apply, fail]);

  /** 静默重新读取：不切换 loading；失败先记进错误条，再 rethrow 让刷新入口提示 */
  const reload = useCallback(async () => {
    const current = requestId.current + 1;

    requestId.current = current;

    try {
      apply(await fetchGovJobNotes(), current);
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

    fetchGovJobNotes()
      .then(
        (snapshot) => apply(snapshot, current),
        (caught: unknown) => fail(caught, current),
      )
      .catch(() => {
        /* 同上：避免未处理的 Promise 拒绝。 */
      });

    return () => {
      requestId.current += 1;
    };
  }, [apply, fail]);

  return { categories, error, items, loading, refresh, reload };
};
