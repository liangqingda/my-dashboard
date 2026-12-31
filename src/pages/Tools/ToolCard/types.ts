import type { ToolEntry, ToolRun } from '@/contracts/tools';

/** 工具卡片 props */
export type ToolCardProps = {
  /** 注册表登记的一条命令 */
  entry: ToolEntry;
  /** 这条命令最近一次运行；还没跑过为 `undefined` */
  run: ToolRun | undefined;
  /** 是不是这条命令正在跑（右上角安装按钮转圈） */
  running: boolean;
  /** 是不是另一条命令在跑（后端单飞，这期间安装按钮禁用） */
  anotherRunning: boolean;
  /** 点卡片正文或右上角安装按钮：触发安装并打开进度弹窗 */
  onInstall: () => void;
  /** 点右上角记录按钮：看这条命令最近一次运行的记录 */
  onOpenLog: () => void;
};
