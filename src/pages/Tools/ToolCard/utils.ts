import type { ToolRun } from '@/contracts/tools';
import { formatDateTime, formatDuration } from '@/utils/format';

/** 卡片底部那行状态：颜色档 + 一句话 */
export type ToolRunMeta = {
  /** 状态点颜色档：跟着最近一次的结果走，没跑过是中性档 */
  status: 'running' | 'success' | 'failed' | 'idle';
  /** 一句话：上次结果与时间，或还没跑过 */
  text: string;
};

/**
 * 卡片底部状态那一行；`null` 表示这行根本不出现（还没跑过的命令不占位置）。
 *
 * @param run 最近一次运行；`undefined` 表示还没跑过
 * @param blocked 当前宿主机跑不了这条命令：文案优先说这件事，别让用户点空
 */
export const resolveRunMeta = (
  run: ToolRun | undefined,
  blocked: boolean,
): ToolRunMeta | null => {
  if (blocked) {
    return { status: 'idle', text: '这条命令只能在 macOS 上执行' };
  }

  if (run === undefined) {
    return null;
  }

  if (run.status === 'running') {
    return {
      status: 'running',
      text: `正在安装 · ${formatDuration(run.durationMs / 1000)}`,
    };
  }

  return {
    status: run.status,
    text: `${run.status === 'success' ? '上次成功' : '上次失败'} · ${formatDateTime(run.startedAt)}`,
  };
};
