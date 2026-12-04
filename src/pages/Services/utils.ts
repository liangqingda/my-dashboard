/**
 * 服务页的纯函数工具：忙碌判定、可访问性、端口展示、状态徽标推导与列表统计。
 */

import type { MenuContentStat } from '@/layouts/MenuContentLayout';
import type { RuntimeInfo, ServiceStatus } from '@/services/types';
import { formatTime } from '@/utils/format';

import type {
  PillView,
  PrimaryServiceAction,
  RuntimeRowView,
  StatusViewInput,
} from './types';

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
 * 端口展示串：主端口在前，附加端口依次跟在后面，有标签时显示成「前端 3000」。
 * 返回空字符串表示这个服务没有端口。
 */
export const formatServicePorts = (service: ServiceStatus): string => {
  if (service.port === null) {
    return '';
  }

  return [
    service.portLabel
      ? `${service.portLabel} ${service.port}`
      : String(service.port),
    ...service.extraPorts.map((port) =>
      port.label ? `${port.label} ${port.port}` : String(port.port),
    ),
  ].join(' · ');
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

/** 服务列表的汇总数字：一次遍历同时数四个口径，标题栏指标与列表口径共用 */
export const summarizeServices = (
  services: ServiceStatus[],
): {
  /** 已登记的服务数 */
  total: number;
  /** 正在运行的个数 */
  running: number;
  /** 构建失败或部署失败的个数 */
  failed: number;
  /** 开机自启的个数 */
  autoStart: number;
} => {
  let running = 0;
  let failed = 0;
  let autoStart = 0;

  for (const service of services) {
    if (service.running) {
      running += 1;
    }

    if (service.build === 'fail' || service.deployOutcome === 'failed') {
      failed += 1;
    }

    if (service.autoStart) {
      autoStart += 1;
    }
  }

  return { total: services.length, running, failed, autoStart };
};

/**
 * 标题栏右侧的一组指标：连接状态 + 上次更新、登记服务数、运行 / 停止 / 异常 / 开机自启。
 * 标签 / 竖线分隔 / 数值配色与截断由外壳 `MenuContentLayout` 统一，这里只按数据拼数组。
 *
 * 运行数走强调绿、异常走状态红；连接状态与更新时间由传入的快照决定。
 */
export const describeServiceStats = ({
  services,
  agentOnline,
  lastUpdated,
}: {
  services: ServiceStatus[];
  agentOnline: boolean;
  lastUpdated: string | null;
}): MenuContentStat[] => {
  const { total, running, failed, autoStart } = summarizeServices(services);
  const updatedLabel = lastUpdated
    ? `上次更新 ${formatTime(lastUpdated)}`
    : '尚未同步';

  return [
    {
      label: '',
      tone: agentOnline ? 'ok' : 'danger',
      value: `${agentOnline ? '已连接' : '已离线'} · ${updatedLabel}`,
    },
    { label: '登记服务', value: String(total) },
    { label: '运行', tone: 'ok', value: String(running) },
    { label: '停止', value: String(total - running) },
    { label: '开机自启', value: String(autoStart) },
    ...(failed > 0
      ? [{ label: '异常', tone: 'danger' as const, value: String(failed) }]
      : []),
  ];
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

/** 宿主模式的一句话说明 */
const HOST_MODE_TEXT: Record<RuntimeInfo['host']['mode'], string> = {
  dev: 'Vite 开发服务器（带 HMR）',
  preview: 'Vite 预览服务（构建产物）',
};

/** 入口层就绪度 → 徽标：三项全通、全部未启用、部分缺失 */
const resolveEntryStatus = (passed: number, total: number): PillView => {
  if (passed === total) {
    return { label: '就绪', tone: 'ok' };
  }

  return passed === 0
    ? { label: '未启用', tone: 'muted' }
    : { label: '部分缺失', tone: 'warn' };
};

/**
 * 运行时条目：页面宿主、本机 agent、入口层三层。
 *
 * 读不到运行时信息时返回空数组，由 `toRuntimeUnavailableRow` 单独兜底：
 * 宿主与入口层的数据都没有时，硬凑三条只会给出假状态。
 *
 * @param info 宿主返回的运行时信息；没读到为 null
 * @param agentOnline agent 是否可达（来自服务列表取数）
 */
export const toRuntimeRows = (
  info: RuntimeInfo | null,
  agentOnline: boolean,
): RuntimeRowView[] => {
  if (!info) {
    return [];
  }

  const { host, entry } = info;
  const origin = host.origin || `http://127.0.0.1:${host.port}`;
  const checks = [
    { label: '443 转发', ok: entry.httpsPort },
    { label: '80 跳转', ok: entry.httpPort },
    { label: '证书', ok: entry.certificate },
  ];
  const passed = checks.filter((check) => check.ok).length;

  return [
    {
      key: 'host',
      name: '页面宿主',
      status: { label: '运行中', tone: 'ok' },
      description: `${HOST_MODE_TEXT[host.mode]}，托管页面与 /api 中间件；当前访问 ${origin}`,
      ports: String(host.port),
      checks: [],
    },
    {
      key: 'agent',
      name: '本机 agent',
      status: agentOnline
        ? { label: '在线', tone: 'ok' }
        : { label: '离线', tone: 'danger' },
      description: '探测、启停与部署本机服务；右侧按钮重启',
      ports: '8787',
      checks: [],
    },
    {
      key: 'entry',
      name: entry.domain ? `入口 ${entry.domain}` : '入口',
      status: resolveEntryStatus(passed, checks.length),
      description: entry.domain
        ? '自定义域名的转发、跳转与证书；只影响域名访问，直连端口不受影响'
        : '未配置自定义域名：443 / 80 转发与证书都不参与访问',
      ports: '443 · 80',
      checks,
    },
  ];
};

/**
 * 读不到运行时信息时的兜底条目：如实说明失败原因，
 * 不让运行时条目整块悄无声息地消失。
 */
export const toRuntimeUnavailableRow = (message: string): RuntimeRowView => ({
  key: 'host',
  name: '运行时',
  status: { label: '不可用', tone: 'muted' },
  description: `读不到运行时信息：${message}`,
  ports: '',
  checks: [],
});
