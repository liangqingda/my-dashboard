import type { ToolRun, ToolRunStatus } from '@/contracts/tools';
import { formatDateTime } from '@/utils/format';

/**
 * 卡片上的「最近安装」一行：
 * - `blocked`：这台机器跑不了，只说明原因（没有时间可报）；
 * - `recent`：最近一次运行的时间与阶段，阶段由卡片渲染成一枚徽标。
 * 压根没跑过时不出现这一行（`resolveRunMeta` 回 `null`）。
 */
export type ToolRunMeta =
  | { kind: 'blocked'; text: string }
  | { kind: 'recent'; status: ToolRunStatus; time: string };

/**
 * 卡片上「最近安装」那一行。
 *
 * @param run 最近一次运行；`undefined` 表示还没跑过
 * @param blocked 当前宿主机跑不了这条命令：文案优先说这件事，别让用户点空
 */
export const resolveRunMeta = (
  run: ToolRun | undefined,
  blocked: boolean,
): ToolRunMeta | null => {
  if (blocked) {
    return { kind: 'blocked', text: '这条命令只能在 macOS 上执行' };
  }

  if (run === undefined) {
    return null;
  }

  return { kind: 'recent', status: run.status, time: formatDateTime(run.startedAt) };
};
