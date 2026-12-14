/**
 * SQL 台的取数：预检与执行两个动作分开，状态由页面决定怎么串。
 *
 * 预检（`prepare`）只分类 + 估影响行数，不执行；执行（`execute`）才真正落库。
 * 写档下页面先 `prepare`、按结果决定是否弹确认，再把确认短语交给 `execute`——
 * 两步都是同一个 hook 的状态，切库或换语句时一起清掉。
 */

import { useCallback, useRef, useState } from 'react';

import { useMounted } from '@/hooks/useMounted';
import { getErrorMessage } from '@/utils/error';

import { runDbExecute, runDbPreview } from '../utils/api';
import type { DbExecution, DbMode, DbPreview } from '../types';

/** SQL 台的预检与执行 */
export const useDbSql = () => {
  const mounted = useMounted();
  const [prepared, setPrepared] = useState<DbPreview | null>(null);
  const [execution, setExecution] = useState<DbExecution | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  /**
   * 预检一段 SQL：失败落进 error，返回 null。
   *
   * @param database 目标库
   * @param sql 语句
   * @param mode 当前档位
   * @returns 预检结果
   */
  const prepare = useCallback(
    async (database: string, sql: string, mode: DbMode): Promise<DbPreview | null> => {
      const current = requestId.current + 1;

      requestId.current = current;
      setLoading(true);
      setError(null);

      try {
        const payload = await runDbPreview(database, sql, mode);

        if (requestId.current !== current || !mounted.current) {
          return null;
        }

        setPrepared(payload.preview);

        return payload.preview;
      } catch (caught) {
        if (requestId.current === current && mounted.current) {
          setError(getErrorMessage(caught, '预检失败'));
        }

        return null;
      } finally {
        if (requestId.current === current && mounted.current) {
          setLoading(false);
        }
      }
    },
    [mounted],
  );

  /**
   * 执行一段 SQL。
   *
   * @param database 目标库
   * @param sql 语句
   * @param mode 当前档位
   * @param options 确认短语与是否备份
   * @returns 执行结果；失败返回 null
   */
  const execute = useCallback(
    async (
      database: string,
      sql: string,
      mode: DbMode,
      options: { confirm?: string; snapshot?: boolean } = {},
    ): Promise<DbExecution | null> => {
      const current = requestId.current + 1;

      requestId.current = current;
      setLoading(true);
      setError(null);

      try {
        const payload = await runDbExecute(database, sql, mode, options);

        if (requestId.current !== current || !mounted.current) {
          return null;
        }

        setExecution(payload.execution);

        return payload.execution;
      } catch (caught) {
        if (requestId.current === current && mounted.current) {
          setExecution(null);
          setError(getErrorMessage(caught, '执行 SQL 失败'));
        }

        return null;
      } finally {
        if (requestId.current === current && mounted.current) {
          setLoading(false);
        }
      }
    },
    [mounted],
  );

  /** 清掉结果与预检：换库、换语句时不该继续显示上一次的 */
  const reset = useCallback(() => {
    requestId.current += 1;
    setPrepared(null);
    setExecution(null);
    setError(null);
    setLoading(false);
  }, []);

  return { error, execute, execution, loading, prepare, prepared, reset };
};
