/**
 * 服务页的纯函数工具：忙碌判定、可访问性、端口展示、状态徽标推导。
 * 归类 / 统计 / 筛选与标题栏指标拼装在 `utils/filter.ts`。
 */

import type { ServiceStatus } from '@/services/types';

import type {
  PillView,
  RowTag,
  PrimaryServiceAction,
  StatusViewInput,
} from './types';

// 归类、统计、筛选、运行时条目与标题栏指标：页面与列表共用一份口径
export {
  classifyRuntimeInfo,
  describeServiceStats,
  resolveRuntimeRows,
  toRuntimeRows,
  toRuntimeUnavailableRow,
} from './utils/filter.ts';

export {
  classifyRuntimeRow,
  classifyService,
  isOwnService,
  isRuntimeUnavailableRow,
  matchesFilter,
  runtimeRowVisible,
  summarizeCategories,
} from './utils/category.ts';

/**
 * 主操作按钮该做什么：运行中且允许停止才能「停止」；
 * 承载当前页面的服务（工作台自身）停掉就打不开页面，只能「重启」；
 * 没运行时按编译结果选「启动」或「重启」。
 */
export const resolvePrimaryAction = (
  service: ServiceStatus,
): PrimaryServiceAction => {
  if (!service.running) {
    return service.build === 'fail' ? 'restart' : 'start';
  }

  return service.canStop ? 'stop' : 'restart';
};

/** 服务是否有可访问的 http 地址并且正在运行 */
export const canOpenService = (service: ServiceStatus): boolean =>
  service.running && /^https?:\/\//.test(service.url ?? '');

/**
 * 端口标签：主端口在前，附加端口依次跟在后面，有标签时显示成「前端 3000」。
 * 每个端口一个 tag，返回空数组表示这个服务没有端口。
 */
export const formatServicePorts = (service: ServiceStatus): RowTag[] => {
  if (service.port === null) {
    return [];
  }

  return [
    {
      label: service.portLabel
        ? `${service.portLabel} ${service.port}`
        : String(service.port),
    },
    ...service.extraPorts.map((port) => ({
      label: port.label ? `${port.label} ${port.port}` : String(port.port),
    })),
  ];
};

/** 由运行态 + 编译态推导状态徽标的文案与色系（渲染期直接推导，无需 effect） */
export const deriveStatusView = ({
  build,
  running,
}: StatusViewInput): PillView => {
  if (running) {
    if (build === 'ok') {
      return { label: '运行中', tone: 'ok' };
    }

    if (build === 'fail') {
      return { label: '编译失败', tone: 'danger' };
    }

    return build === 'starting'
      ? { label: '启动中', tone: 'warn' }
      : { label: '运行待确认', tone: 'warn' };
  }

  return build === 'fail'
    ? { label: '启动失败', tone: 'danger' }
    : { label: '已停止', tone: 'muted' };
};

/** 日志正文：有输出就原样显示，没有时区分「正在读取」与「确实没有」 */
export const resolveLogContent = (log: string, loading: boolean): string => {
  if (log.trim()) {
    return log;
  }

  return loading ? '正在读取日志…' : '暂无日志输出';
};

/** 构建耗时：保留一位小数的秒数，提示框里读得快 */
export const formatBuildDuration = (durationMs: number): string =>
  `${(durationMs / 1000).toFixed(1)} 秒`;
