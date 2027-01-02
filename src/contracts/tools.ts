/**
 * 工具页契约：一次性命令（装真机、跑构建之类）的登记、运行记录与运行阶段。
 *
 * 注册表是静态配置：后端把每条命令的目标、可执行文件与工作目录写死在自己的配置里，
 * 前端只按 id 触发；命令参数不来自请求体，避免前端拼出配置外的命令。
 */

/** 工具条目的分组：现在只有「安装应用」，后续再加其它工具类动作 */
export type ToolGroupKey = 'install';

/**
 * 一条命令能装到哪一段（iPhone 的 iOS、iPad 的 iPadOS、本机的 macOS 这类目标）。
 * 档位由注册表给，页面只照它画分段控件、触发时回传 `id`，不拼注册表以外的值。
 */
export type ToolTarget = {
  /** 段标识：请求体带的就是它，注册表按它挑那一份参数 */
  id: string;
  /** 分段控件上的文案（如「iPadOS」） */
  label: string;
};

/**
 * 一条工具命令的登记项（后端 `server/tools/registry.ts` 与前端展示共用同一份形状）。
 * 后端配置自己持有可执行文件与路径，这里只描述页面要展示的字段。
 */
export type ToolEntry = {
  /** 稳定标识：触发命令与前后端匹配都用它 */
  id: string;
  /** 分组：归到哪一类工具 */
  group: ToolGroupKey;
  /** 页面上的条目标题（如「Documents App」） */
  title: string;
  /** 一句话说明：命令做什么、目标是什么 */
  description: string;
  /** 触发条件：只有 macOS 才渲染可执行入口（真机安装是 Apple 链路） */
  platform: 'darwin' | 'any';
  /**
   * 卡片上的放大图标（被操作 App 的成品图标）：同源取图地址，可直接当 `img` 的 `src`。
   * `null` 表示这条命令没有自己的图标，页面用分组图标兜底。
   */
  iconUrl: string | null;
  /**
   * 构建产物包的体积（字节）：卡片上排在时间前面。还没构建过或读不到包目录时为 `null`，
   * 页面就不显示体积这一段。
   */
  sizeBytes: number | null;
  /**
   * 可选的安装段：空数组表示这条命令没有别的目标，点安装照注册表默认参数跑；
   * 有值时点安装先让人选一段（第一段是默认）。
   */
  targets: readonly ToolTarget[];
  /**
   * 执行前要先拿到登录钥匙串密码：带签名的那类命令要读登录钥匙串里的开发者私钥，
   * 密码框改成在站点里收（而不是 macOS 的系统弹窗），页面据此决定点安装时先开授权窗。
   */
  needsKeychain: boolean;
  /**
   * 这台机器上的签名授权是不是已经办好：`false` 表示还差一次密码（钥匙串锁着、
   * 或还没为当前开发者证书办过授权）。只有 `needsKeychain` 的命令才可能为 `false`；
   * 比较老的清单没有这个字段时按 `true` 之外的「没办好」验，见 `services/tools.ts`。
   */
  keychainReady: boolean;
};

/**
 * 触发一条命令时带的请求体：有段的命令带选中的那一段；签名类命令只在这台机器还没授权时
 * 才带密码（授权办过之后不带，后端直接起进程）。
 * 密码只用于解锁钥匙串并给 codesign 授权，后端不落盘、不进运行日志。
 */
export type ToolRunRequest = {
  /** 登录钥匙串密码；`undefined` 表示这次没给 */
  keychainPassword?: string;
  /** 装到哪一段：取 `targets` 里的 id；`undefined` 表示按注册表第一段跑 */
  target?: string;
};

/** 一次运行的阶段：还在跑 / 成功退出 / 失败退出 */
export type ToolRunStatus = 'running' | 'success' | 'failed';

/**
 * 一次命令运行的记录。
 *
 * 命令是跑完即退出的子进程，但页面要在过程中看进度、关掉弹窗之后还得接着跑：
 * 记录由后端持有，前端只按运行 id 轮询；跑完的最后一条留在后端（并落盘），
 * 「查看最近一次日志」翻的就是它。
 */
export type ToolRun = {
  /** 运行 id：后端每次起进程生成，轮询与按 id 查记录都用它 */
  id: string;
  /** 触发的是哪条命令 */
  toolId: string;
  /** 当前阶段 */
  status: ToolRunStatus;
  /** 开始时间（epoch 毫秒） */
  startedAt: number;
  /** 结束时间；还在跑时为 null */
  endedAt: number | null;
  /** 耗时：跑着时是「到查询这一刻」，跑完后定格 */
  durationMs: number;
  /** 退出码；没跑起来 / 被信号终止时为 null */
  exitCode: number | null;
  /** stdout + stderr 合并的累积输出（只留尾部固定长度） */
  output: string;
  /** 失败原因一句话；成功与运行中为空串 */
  message: string;
};
