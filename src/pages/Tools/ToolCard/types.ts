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
  /** 点右上角安装按钮：触发安装并打开进度弹窗 */
  onInstall: () => void;
  /** 点右上角日志按钮：看这条命令最近一次运行的日志 */
  onOpenLog: () => void;
  /** 点右上角钥匙按钮：只补签名授权、不起进程（系统窗又冒出来时用） */
  onAuthorize: () => void;
};
