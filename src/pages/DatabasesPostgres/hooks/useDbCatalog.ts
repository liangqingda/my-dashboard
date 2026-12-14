import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import { fetchDbCatalog } from '../utils/api';
import type { DbSchema } from '../types';

/** 空清单提到模块级：每次渲染新建会让下游 memo 与折叠状态对不上 */
const EMPTY_SCHEMAS: DbSchema[] = [];

/** 一个库的 schema / 对象清单：切库时重读 */
export const useDbCatalog = (database: string | null) => {
  const [schemas, setSchemas] = useState<DbSchema[]>(EMPTY_SCHEMAS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    if (!database) {
      setSchemas(EMPTY_SCHEMAS);
      setLoading(false);
      setError(null);

      return;
    }

    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setError(null);

    try {
      const payload = await fetchDbCatalog(database);

      if (requestId.current !== current) {
        return;
      }

      setSchemas(payload.schemas);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      setSchemas(EMPTY_SCHEMAS);
      setError(getErrorMessage(caught, '读取库结构失败'));

      throw caught;
    } finally {
      if (requestId.current === current) {
        setLoading(false);
      }
    }
  }, [database]);

  useEffect(() => {
    // 首屏这次放进宏任务：effect 体里直接取数会在同一轮渲染写状态，触发级联渲染
    const timer = window.setTimeout(() => {
      void reload().catch(() => {
        // 失败已经落进 error，这里只兜住宏任务里的未处理拒绝
      });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      requestId.current += 1;
    };
  }, [reload]);

  return { error, loading, reload, schemas };
};
