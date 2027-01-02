/**
 * 工具命令的运行状态：触发、轮询进度、读最近一次记录。
 *
 * 状态放在页面这一层而不是弹窗里：关掉弹窗后命令还在跑，进度得继续跟，
 * 卡片右上角的安装按钮也要一直转着圈。轮询只在「有命令在跑」时开，
 * 跑完（或读不到进度）立刻停——页面不挂常驻定时器。
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import type { ToolEntry, ToolRun } from '@/contracts/tools';
import { fetchLastToolRun, fetchToolRun, startToolRun } from '@/services/tools';
import { getErrorMessage } from '@/utils/error';
import { formatDuration } from '@/utils/format';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

/** 进度刷新间隔：装机构建是几十秒到几分钟的事，1 秒一刷足够看进度 */
const POLL_INTERVAL_MS = 1_000;

/** 收场提示：成功给耗时，失败给后端挑好的那一条原因 */
const settleMessage = (run: ToolRun): string =>
  run.status === 'success'
    ? `用时 ${formatDuration(run.durationMs / 1000)}`
    : run.message || '命令未成功退出';

/** 读进度失败时写进记录的说明：读不到进度不代表命令一定停了，别把它说成失败原因 */
const PROGRESS_LOST_MESSAGE = '读取执行进度失败，命令可能仍在后台运行';

/**
 * 工具命令的运行状态。
 *
 * @param entries 当前页面的命令清单：进页面与手动刷新时按它们的 id 补读「最近一次」
 */
export const useToolRuns = (entries: readonly ToolEntry[]) => {
  /** 每条命令最近一次运行（含正在跑的那条） */
  const [runs, setRuns] = useState<Record<string, ToolRun>>({});
  /** 正在跑的运行 id：只有它在，轮询才转 */
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  /** 正在从后端读「最近一次」的命令 id：日志弹窗据此给就地转圈 */
  const [loadingLastId, setLoadingLastId] = useState<string | null>(null);

  /** 按开始时间取新：触发与补读会并发，后到的旧记录不许盖掉新记录 */
  const mergeRun = useCallback((run: ToolRun) => {
    setRuns((prev) => {
      const current = prev[run.toolId];
      /** 已有一条更早的才算旧记录；`hasOwn` 挡住「这条命令还没记录」的索引读 */
      const stale =
        Object.hasOwn(prev, run.toolId) && current.startedAt > run.startedAt;

      return stale ? prev : { ...prev, [run.toolId]: run };
    });
  }, []);

  /** 补读每条命令「最近一次」：命中的那条还在跑就接上轮询（刷新页面后卡片照样转圈） */
  const hydrate = useCallback(
    (ids: readonly string[]): Promise<void> => {
      const load = async (): Promise<void> => {
        const loaded = await Promise.allSettled(ids.map((id) => fetchLastToolRun(id)));

        for (const result of loaded) {
          if (result.status !== 'fulfilled' || result.value === null) {
            continue;
          }

          const run = result.value;

          mergeRun(run);

          if (run.status === 'running') {
            setActiveRunId(run.id);
          }
        }
      };

      return load();
    },
    [mergeRun],
  );

  const ids = useMemo(() => entries.map((entry) => entry.id), [entries]);

  // 进页面读一次「最近一次」：卡片上直接显示上次结果，命令还在跑时也能接上轮询
  useEffect(() => {
    if (ids.length === 0) {
      return;
    }

    void hydrate(ids);
  }, [hydrate, ids]);

  // 标题栏刷新：清单由页面自己补，运行记录在这里补，两份一起等结束
  useEffect(() => onPageRefresh(() => hydrate(ids)), [hydrate, ids]);

  /**
   * 触发一条命令：回包即运行记录，之后的进度交给下面的轮询。
   *
   * @param toolId 命令 id
   * @param keychainPassword 签名类命令的登录钥匙串密码；后端拿它先完成授权再起进程
   * @param target 装到哪一段；不给就让后端按第一段跑
   */
  const start = useCallback(
    async (toolId: string, keychainPassword?: string, target?: string): Promise<void> => {
      const run = await startToolRun(toolId, keychainPassword, target);

      mergeRun(run);
      setActiveRunId(run.status === 'running' ? run.id : null);
    },
    [mergeRun],
  );

  /** 读一条命令「最近一次」：日志弹窗在内存里没有记录时用它补一次 */
  const loadLast = useCallback(
    async (toolId: string): Promise<void> => {
      setLoadingLastId(toolId);

      try {
        const run = await fetchLastToolRun(toolId);

        if (run === null) {
          return;
        }

        mergeRun(run);

        if (run.status === 'running') {
          setActiveRunId(run.id);
        }
      } catch (error) {
        notify({
          color: 'red',
          autoClose: false,
          message: getErrorMessage(error, '读取最近一次日志失败'),
          title: '读取最近一次日志失败',
        });
      } finally {
        setLoadingLastId(null);
      }
    },
    [mergeRun],
  );

  // 有命令在跑才轮询；跑完立刻停，并把结果落进记录、弹一条收场提示
  useEffect(() => {
    if (activeRunId === null) {
      return;
    }

    let cancelled = false;
    let inFlight = false;

    const tick = async () => {
      if (inFlight) {
        return;
      }

      inFlight = true;

      try {
        const run = await fetchToolRun(activeRunId);

        if (cancelled) {
          return;
        }

        mergeRun(run);

        if (run.status === 'running') {
          return;
        }

        setActiveRunId(null);
        notify({
          autoClose: run.status === 'success' ? 4000 : false,
          color: run.status === 'success' ? 'teal' : 'red',
          message: settleMessage(run),
          title: run.status === 'success' ? '执行完成' : '执行失败',
        });
      } catch (error) {
        if (cancelled) {
          return;
        }

        setActiveRunId(null);
        setRuns((prev) => {
          const hit = Object.values(prev).find((item) => item.id === activeRunId);

          return hit === undefined
            ? prev
            : {
                ...prev,
                [hit.toolId]: {
                  ...hit,
                  endedAt: Date.now(),
                  message: PROGRESS_LOST_MESSAGE,
                  status: 'failed',
                },
              };
        });
        notify({
          autoClose: false,
          color: 'red',
          message: getErrorMessage(error, PROGRESS_LOST_MESSAGE),
          title: '读取执行进度失败',
        });
      } finally {
        inFlight = false;
      }
    };

    void tick();

    const timer = setInterval(() => void tick(), POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeRunId, mergeRun]);

  return { loadingLastId, runs, start, loadLast };
};
