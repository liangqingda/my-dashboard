/**
 * 本机服务模块的类型定义。
 * 与 agent/server.mjs 的 /api/services 返回结构保持一致：列表接口只返回展示需要的字段，
 * 日志正文由 `GET /api/services/:id/log` 单独读取。
 */

import type { ReactNode } from 'react';

export type * from '@/contracts/services';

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
  /** 访问地址：http 链接或 localhost:port 端点，可能为 null */
  url: string | null;
  /** GitHub 远程仓库地址，可能为 null */
  repo: string | null;
  /** 是否开机自动启动（如 brew launchd / LaunchAgent 托管） */
  autoStart: boolean;
  /** 是否允许停止；承载当前页面的服务（工作台自身）为 false，只能重启 */
  canStop: boolean;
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

/** 可以对单个服务执行的操作 */
export type ServiceAction = 'start' | 'stop' | 'restart';

/** 正在进行的操作：serviceId → 操作名 */
export type ServiceBusy = Partial<Record<string, ServiceAction>>;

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
};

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
};

/** ServicesProvider 的 props */
export type ServicesProviderProps = {
  /** 需要注入服务上下文的子树 */
  children: ReactNode;
};
