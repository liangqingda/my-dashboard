import { useCallback, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import { runDbQuery } from '../utils/api';
import type { DbQueryResult } from '../types';

/** 只读 SQL 台：手动执行，不做自动重跑 */
export const useDbQuery = () => {
  const [result, setResult] = useState<DbQueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  /** 执行一条语句：失败落进 error，不算异常流程 */
  const run = useCallback(async (database: string, sql: string): Promise<void> => {
    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setError(null);

    try {
      const payload = await runDbQuery(database, sql);

      if (requestId.current !== current) {
        return;
      }

      setResult(payload.result);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      setResult(null);
      setError(getErrorMessage(caught, '执行 SQL 失败'));
    } finally {
      if (requestId.current === current) {
        setLoading(false);
      }
    }
  }, []);

  /** 清掉结果：换库时不该继续显示上一个库的表格 */
  const reset = useCallback(() => {
    requestId.current += 1;
    setResult(null);
    setError(null);
    setLoading(false);
  }, []);

  return { error, loading, reset, result, run };
};
