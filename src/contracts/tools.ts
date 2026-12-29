/**
 * 工具页契约：一次性命令（装真机、跑构建之类）的登记与执行结果。
 *
 * 注册表是静态配置：后端把每条命令的目标、可执行文件与工作目录写死在自己的配置里，
 * 前端只按 id 触发；命令参数不来自请求体，避免前端拼出配置外的命令。
 */

/** 工具条目的分组：现在只有「安装应用」，后续再加其它工具类动作 */
export type ToolGroupKey = 'install';

/**
 * 一条工具命令的登记项（后端 `server/tools/registry.ts` 与前端展示共用同一份形状）。
 * 后端配置自己持有可执行文件与路径，这里只描述页面要展示的字段。
 */
export type ToolEntry = {
  /** 稳定标识：触发命令与前后端匹配都用它 */
  id: string;
  /** 分组：归到哪一类工具 */
  group: ToolGroupKey;
  /** 页面上的条目标题（如「Documents」） */
  title: string;
  /** 一句话说明：命令做什么、目标是什么 */
  description: string;
  /** 触发条件：只有 macOS 才渲染可执行入口（真机安装是 Apple 链路） */
  platform: 'darwin' | 'any';
};

/**
 * 一次命令执行的结果。
 *
 * 命令是一次性跑完即退出的子进程，非常驻服务；回包带回尾部输出与退出码，
 * 页面据此展示成功 / 失败与日志，不做长连接跟踪。
 */
export type ToolRunOutcome = {
  /** 是否成功退出（退出码 0） */
  ok: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 退出码；没跑起来 / 被信号终止时为 null */
  exitCode: number | null;
  /** 尾部输出（stdout + stderr 合并，截断到固定长度）；成功时也保留几行结果 */
  output: string;
  /** 失败原因：命令没找到、超时、被终止这类一句话原因；成功时为空串 */
  message: string;
};
