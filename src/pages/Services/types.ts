/**
 * 服务页的类型定义：页面内多个组件 / hook 共享的结构。
 * 只被单个组件使用的 props 写在各自组件目录的 types.ts 里。
 */

import type { BuildState, ServiceAction } from '@/services/types';

/** 状态徽标的色系 */
export type PillTone = 'ok' | 'warn' | 'danger' | 'muted';

/** 服务行的主操作动作：停止 / 启动 / 重启（部署另有按钮） */
export type PrimaryServiceAction = Exclude<ServiceAction, 'deploy'>;

/** 状态徽标要展示的内容 */
export type PillView = {
  /** 文案，如「运行中」 */
  label: string;
  /** 色系 */
  tone: PillTone;
};

/** 由运行态与编译态推导徽标的入参 */
export type StatusViewInput = {
  /** 编译 / 启动状态 */
  build: BuildState;
  /** 进程是否在运行 */
  running: boolean;
};

/** 日志面板状态（useServiceLog 的返回契约） */
export type ServiceLogState = {
  /** 日志正文 */
  log: string;
  /** 是否正在读取 */
  loading: boolean;
  /** 读取或清空失败的原因 */
  error: string | null;
  /** 是否正在清空 */
  clearing: boolean;
  /** 清空当前 kind 的日志并重新读取 */
  clear: () => Promise<void>;
};

/** 运行时条目：页面宿主 / 本机 agent / 入口层 */
export type RuntimeRowKey = 'host' | 'agent' | 'entry';

/** 列表分组键：本站服务（运行时层 + 工作台自身）与其它登记服务 */
export type ServiceGroupKey = 'own' | 'external';

/** 标题栏可点筛选的口径：登记服务 / 运行 / 停止 / 异常 / 开机自启；空表示不筛选 */
export type ServiceFilter =
  | 'registered'
  | 'running'
  | 'stopped'
  | 'failed'
  | 'autoStart'
  | null;

/** 一条列表条目的归类：服务行或运行时条目都归到这几个口径，统计与筛选共用 */
export type ServiceCategory = {
  /** 进程 / 状态是否在运行 */
  running: boolean;
  /** 编译失败、部署失败等异常 */
  failed: boolean;
  /** 是否开机自启 */
  autoStart: boolean;
};

/** 标题右侧的 tag：端口与检查项共用一种形态，按分组用竖线隔开 */
export type RowTag = {
  /** 展示文案，如「4173」「443 转发」「证书」 */
  label: string;
  /** 探测结果：true 正常 / false 异常；不做探测的 tag 不带这个字段 */
  ok?: boolean;
};

/** 运行时条目在服务清单里的展示模型 */
export type RuntimeRowView = {
  /** 稳定 key，列表 key 用 */
  key: RuntimeRowKey;
  /** 条目名 */
  name: string;
  /** 主状态徽标 */
  status: PillView;
  /** 说明文案 */
  description: string;
  /** 端口标签，逐个渲染成 tag；空数组不渲染 */
  ports: RowTag[];
  /** 是否由 launchd 守护进程开机托管（计入开机自启筛选与计数） */
  autoStart: boolean;
  /** 附带的检查项（入口层的证书），与端口同一组 tag 形态 */
  checks: RowTag[];
};
