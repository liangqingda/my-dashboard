import type { ToolRun } from '@/contracts/tools';
import { formatDateTime, formatDuration } from '@/utils/format';

/**
 * 状态徽标右边那行：用时、退出码与开始时间，跑着时只报已用时。
 *
 * @param run 正在看的那次运行
 */
export const resolveRunMetaText = (run: ToolRun): string => {
  const elapsed = `用时 ${formatDuration(run.durationMs / 1000)}`;

  if (run.status === 'running') {
    return `已${elapsed}`;
  }

  const exit = run.exitCode === null ? '' : ` · 退出码 ${run.exitCode}`;

  return `${elapsed}${exit} · 开始于 ${formatDateTime(run.startedAt)}`;
};
