import type { ToolRun } from '@/contracts/tools';

/** 运行进度弹窗 props */
export type ToolRunModalProps = {
  /** 是否打开 */
  opened: boolean;
  /** header 标题：安装进度 / 最近一次记录由调用方区分 */
  title: string;
  /** 要展示的那次运行；还没跑过为 `undefined` */
  run: ToolRun | undefined;
  /** 正在从后端读「最近一次记录」：进度区就地转圈，不出空态 */
  loading: boolean;
  /** 关闭弹窗（命令照常跑，进度接着轮询） */
  onClose: () => void;
};
