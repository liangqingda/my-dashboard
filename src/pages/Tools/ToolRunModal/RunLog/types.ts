import type { ToolRun } from '@/contracts/tools';

/** 日志区 props */
export type RunLogProps = {
  /** 正在从后端读「最近一次」：日志区就地转圈，不出空态 */
  loading: boolean;
  /** 要看的那次运行；还没跑过为 `undefined` */
  run: ToolRun | undefined;
};
