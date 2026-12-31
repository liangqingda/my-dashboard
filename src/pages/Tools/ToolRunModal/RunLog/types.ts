import type { ToolRun } from '@/contracts/tools';

/** 进度区 props */
export type RunLogProps = {
  /** 正在从后端读「最近一次」：进度区就地转圈，不出空态 */
  loading: boolean;
  /** 要看的那次运行；还没跑过为 `undefined` */
  run: ToolRun | undefined;
};
