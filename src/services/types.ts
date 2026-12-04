/**
 * 本机服务模块的类型定义。
 * 与 agent/server.mjs 的 /api/services 返回结构保持一致：列表接口只返回展示需要的字段，
 * 日志正文由 `GET /api/services/:id/log` 单独读取。
 */

import type { ReactNode } from 'react';

/** 编译 / 启动状态 */
export type BuildState = 'ok' | 'fail' | 'starting' | 'stopped' | 'unknown';

/** 进程退出信息 */
export type ProcessExit = {
  /** 退出码；spawn 失败时为 'spawn-error' */
  code: number | string | null;
  /** 退出信号，如 'SIGTERM' */
  signal: string | null;
  /** 退出时间（ISO 8601） */
  at: string;
  /** 额外错误信息（可选） */
  message?: string;
};

/** 单个服务的运行时状态快照 */
export type ServiceStatus = {
  /** 服务唯一标识 */
  id: string;
  /** 展示名称 */
  name: string;
  /** 一句话描述 */
  description: string;
  /** 工作目录 */
  cwd: string;
  /** 对外端口，可能为 null */
  port: number | null;
  /** 主端口的展示标签（如"前端"），可选 */
  portLabel: string | null;
  /** 附加端口（如全栈服务的后端端口），用于展示 */
  extraPorts: Array<{ port: number; label?: string }>;
  /** 访问地址：http 链接或 localhost:port 端点，可能为 null */
  url: string | null;
  /** 部署后的线上网页地址，可能为 null */
  deployedUrl: string | null;
  /** GitHub 远程仓库地址，可能为 null */
  repo: string | null;
  /** 是否开机自动启动（如 brew launchd / LaunchAgent 托管） */
  autoStart: boolean;
  /** 是否允许停止；承载当前页面的服务（工作台自身）为 false，只能重启 */
  canStop: boolean;
  /** 是否配置了部署命令（如部署到 CloudBase） */
  canDeploy: boolean;
  /** 是否正在部署中 */
  deploying: boolean;
  /** 最近一次部署结果：success / failed / null（未部署过或进行中） */
  deployOutcome: 'success' | 'failed' | null;
  /** 最近一次部署完成时间（ISO 8601） */
  lastDeployAt: string | null;
  /** 进程是否在运行 */
  running: boolean;
  /** 匹配到的进程 pid 列表 */
  pids: number[];
  /** 编译 / 启动状态 */
  build: BuildState;
  /** 最近一次启动时间（ISO 8601），从未启动为 null */
  lastStartedAt: string | null;
  /** 最近一次进程退出信息，可能为 null */
  lastExit: ProcessExit | null;
  /** 启动命令 */
  startCmd: string[];
  /** 停止命令 */
  stopCmd: string[];
};

/**
 * 运行时信息：页面宿主与入口层的状态。
 * 由宿主的 `GET /api/runtime` 返回（`scripts/vite/runtime.ts`），服务页据此展示
 * 「页面宿主 / 本机 agent / 入口」三条运行时条目；与 agent 的接口是两条独立链路。
 */
export type RuntimeInfo = {
  /** 页面宿主 */
  host: {
    /** 开发服务器（3000）或预览服务（4173） */
    mode: 'dev' | 'preview';
    /** 宿主监听端口 */
    port: number;
    /** 宿主是否以 https 提供服务 */
    https: boolean;
    /** 这次请求的访问来源，如 https://dashboard.com；取不到时为空串 */
    origin: string;
  };
  /** 入口层 */
  entry: {
    /** 自定义域名的 Host 白名单首项，未配置为 null */
    domain: string | null;
    /** 443 是否在监听（TCP 转发到 preview） */
    httpsPort: boolean;
    /** 80 是否在监听（一律 301 到 https） */
    httpPort: boolean;
    /** `.certs/` 下的证书与私钥是否齐全 */
    certificate: boolean;
  };
};

/** 构建结果（`POST /api/build`）：服务页「页面宿主」行的构建按钮读它 */
export type BuildOutcome = {
  /** 是否构建成功 */
  ok: boolean;
  /** 耗时（毫秒） */
  durationMs: number;
  /** 失败原因；成功时为空串 */
  message: string;
};

/** 可以对单个服务执行的操作 */
export type ServiceAction = 'start' | 'stop' | 'restart' | 'deploy';

/** 正在进行的操作：serviceId → 操作名 */
export type ServiceBusy = Partial<Record<string, ServiceAction>>;

/** 一条「最近操作」记录 */
export type ServiceActivity = {
  /** 记录 id */
  id: string;
  /** 服务展示名称 */
  serviceName: string;
  /** 操作文案，如「启动成功」「部署完成」 */
  label: string;
  /** 发生时间（ISO 8601） */
  at: string;
  /** 是否成功 */
  success: boolean;
};

/** 服务状态上下文暴露给页面的全部能力 */
export type UseServicesResult = {
  /** 服务列表快照 */
  services: ServiceStatus[];
  /** 是否还在首次读取 */
  loading: boolean;
  /** 是否有请求正在进行 */
  refreshing: boolean;
  /** 本机 agent 是否可达 */
  agentOnline: boolean;
  /** 最近一次读取失败的原因 */
  error: string | null;
  /** 最近一次成功读取的时间（ISO 8601） */
  lastUpdated: string | null;
  /** 本次浏览会话的操作记录 */
  activity: ServiceActivity[];
  /** 正在进行中的操作 */
  busy: ServiceBusy;
  /** 重新读取服务状态；进行中的请求会被合并 */
  refresh: () => Promise<void>;
  /** 启动服务 */
  start: (id: string) => Promise<void>;
  /** 停止服务 */
  stop: (id: string) => Promise<void>;
  /** 重启服务 */
  restart: (id: string) => Promise<void>;
  /** 部署服务 */
  deploy: (id: string) => Promise<void>;
};

/** 日志类型：运行日志 / 部署日志 */
export type LogKind = 'service' | 'deploy';

/** 全局 CLI 命令（来自 ~/.zshrc 的别名 / 函数） */
export type CliCommand = {
  /** 命令名 */
  name: string;
  /** 类型：alias 别名 / function 函数 */
  type: 'alias' | 'function';
  /** 一句话说明 */
  desc: string;
  /** 分组：alias / postgres / redis / other */
  group: string;
};

/** 记录一条最近操作：服务名 / 文案 / 是否成功 */
export type RecordActivity = (
  serviceName: string,
  label: string,
  success: boolean,
) => void;

/** 服务快照取数 hook 暴露的状态 */
export type ServicesSnapshotState = {
  /** 服务列表快照 */
  services: ServiceStatus[];
  /** 是否还在首次读取 */
  loading: boolean;
  /** 是否有请求正在进行 */
  refreshing: boolean;
  /** 本机 agent 是否可达 */
  agentOnline: boolean;
  /** 最近一次读取失败的原因 */
  error: string | null;
  /** 最近一次成功读取的时间（ISO 8601） */
  lastUpdated: string | null;
  /** 重新读取；进行中的请求直接复用 */
  refresh: () => Promise<void>;
  /** 等动作前可能在飞的那次读取落地，再读一次动作后的状态 */
  refreshAfterSettled: () => Promise<void>;
};

/** 服务操作 hook 暴露的能力 */
export type ServiceActions = {
  /** 正在进行中的操作，按 serviceId 索引 */
  busy: ServiceBusy;
  /** 启动服务 */
  start: (id: string) => Promise<void>;
  /** 停止服务 */
  stop: (id: string) => Promise<void>;
  /** 重启服务 */
  restart: (id: string) => Promise<void>;
  /** 部署服务 */
  deploy: (id: string) => Promise<void>;
};

/** 最近操作 hook 暴露的状态 */
export type ServiceActivityState = {
  /** 本次浏览会话的操作记录，最新的在前 */
  activity: ServiceActivity[];
  /** 记录一条操作 */
  record: RecordActivity;
};

/** ServicesProvider 的 props */
export type ServicesProviderProps = {
  /** 需要注入服务上下文的子树 */
  children: ReactNode;
};
