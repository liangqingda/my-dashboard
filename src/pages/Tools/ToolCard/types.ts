import type { ToolEntry } from '@/contracts/tools';

/** 工具卡片 props */
export type ToolCardProps = {
  /** 注册表登记的一条命令 */
  entry: ToolEntry;
  /** 当前是否正在跑这条命令 */
  running: boolean;
  /** 是不是另一条命令在跑（这期间其它按钮禁用） */
  anotherRunning: boolean;
  /** 一条命令开始执行：页面据此登记正在跑的条目 */
  onStart: (id: string) => void;
  /** 一条命令结束执行：页面清掉正在跑的条目 */
  onEnd: () => void;
};
