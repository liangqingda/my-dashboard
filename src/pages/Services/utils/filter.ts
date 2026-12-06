/**
 * 服务页的归类、统计与筛选纯函数：两类条目（登记服务 + 运行时）共用一份口径，
 * 标题栏指标与列表显隐都从这里取，避免两处各判一遍导致漂移。
 */

import type { RuntimeInfo } from '@/services/types';

import type {
  PillView,
  RowTag,
  RuntimeRowView,
  ServiceCategory,
  ServiceFilter,
} from '../types';

import {
  classifyRuntimeRow,
  summarizeCategories,
} from './category.ts';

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
  /** 入口层的两个端口自带探测结果，放在标题右侧的 tag 上，不再在检查项里重复一遍 */
  const entryPorts: RowTag[] = [
    { label: '443 转发', ok: entry.httpsPort },
    { label: '80 跳转', ok: entry.httpPort },
  ];
  const checks = [{ label: '证书', ok: entry.certificate }];
  const probes = [
    ...entryPorts.map((port) => port.ok),
    ...checks.map((check) => check.ok),
  ];
  const passed = probes.filter(Boolean).length;

  return [
    {
      key: 'host',
      name: '页面宿主',
      status: { label: '运行中', tone: 'ok' },
      description: `${HOST_MODE_TEXT[host.mode]}，托管页面与 /api 中间件；当前访问 ${origin}`,
      ports: [{ label: String(host.port) }],
      autoStart: true,
      checks: [],
    },
    {
      key: 'agent',
      name: '本机 agent',
      status: agentOnline
        ? { label: '在线', tone: 'ok' }
        : { label: '离线', tone: 'danger' },
      description:
        '常驻本机的中控进程：页面通过它探测各开发服务状态，执行启动 / 停止 / 重启与部署，并读取服务日志',
      ports: [{ label: '8787' }],
      autoStart: true,
      checks: [],
    },
    {
      key: 'entry',
      name: entry.domain ? `入口 ${entry.domain}` : '入口',
      status: resolveEntryStatus(passed, probes.length),
      description: entry.domain
        ? '自定义域名的转发、跳转与证书；只影响域名访问，直连端口不受影响'
        : '未配置自定义域名：443 / 80 转发与证书都不参与访问',
      ports: entryPorts,
      autoStart: true,
      checks,
    },
  ];
};

/** 兜底条目：读不到运行时信息，不算自启托管口径 */
export const toRuntimeUnavailableRow = (message: string): RuntimeRowView => ({
  key: 'host',
  name: '运行时',
  status: { label: '不可用', tone: 'muted' },
  description: `读不到运行时信息：${message}`,
  ports: [],
  autoStart: false,
  checks: [],
});

/**
 * 运行时信息 → 归类口径列表：与展示行同一份推导（`toRuntimeRows`）。
 * 读不到运行时信息时返回空数组，由列表单独兜底不可用条目。
 */
export const classifyRuntimeInfo = (
  info: RuntimeInfo | null,
  agentOnline: boolean,
): ServiceCategory[] =>
  toRuntimeRows(info, agentOnline).map(classifyRuntimeRow);

/** 由运行时信息 / 读取失败原因组装展示条目；两者都没有时为空数组 */
export const resolveRuntimeRows = (
  info: RuntimeInfo | null,
  agentOnline: boolean,
  infoError: string | null,
): RuntimeRowView[] => {
  if (info) {
    return toRuntimeRows(info, agentOnline);
  }

  if (infoError) {
    return [toRuntimeUnavailableRow(infoError)];
  }

  return [];
};

/**
 * 标题栏右侧的一组指标：连接状态 + 上次更新、登记服务、运行 / 停止 / 异常 / 开机自启。
 * 标签 / 竖线分隔 / 数值配色与截断由外壳 `MenuContentLayout` 统一，这里只按数据拼数组。
 *
 * 「登记服务」切到只看登记服务、隐藏运行时条目；运行数走强调绿、异常走状态红；
 * 可筛选条目挂上 `onToggle`，再点当前项取消筛选。
 */
export type ServiceStatInput = {
  /** 已登记服务的条数（不含运行时条目） */
  serviceCount: number;
  categories: ServiceCategory[];
  filter: ServiceFilter;
  onToggle: (filter: Exclude<ServiceFilter, null>) => void;
  agentOnline: boolean;
  lastUpdated: string | null;
};

/** 指标行的视图模型：只留本页需要的字段，外壳类型由页面层对齐 */
export type ServiceStatView = {
  label: string;
  tone?: 'normal' | 'ok' | 'danger';
  value: string;
  active?: boolean;
  onToggle?: () => void;
};

export const describeServiceStats = ({
  serviceCount,
  categories,
  filter,
  onToggle,
  agentOnline,
  lastUpdated,
}: ServiceStatInput): ServiceStatView[] => {
  const { total, running, failed, autoStart } = summarizeCategories(categories);
  const updatedLabel = lastUpdated
    ? `上次更新 ${lastUpdated.slice(11, 16)}`
    : '尚未同步';
  const toggle =
    (key: Exclude<ServiceFilter, null>) => () => onToggle(key);

  return [
    {
      label: '',
      tone: agentOnline ? 'ok' : 'danger',
      value: `${agentOnline ? '已连接' : '已离线'} · ${updatedLabel}`,
    },
    {
      label: '登记服务',
      value: String(serviceCount),
      active: filter === 'registered',
      onToggle: toggle('registered'),
    },
    {
      label: '运行',
      tone: 'ok',
      value: String(running),
      active: filter === 'running',
      onToggle: toggle('running'),
    },
    {
      label: '停止',
      value: String(total - running),
      active: filter === 'stopped',
      onToggle: toggle('stopped'),
    },
    ...(failed > 0
      ? [
          {
            label: '异常',
            tone: 'danger' as const,
            value: String(failed),
            active: filter === 'failed',
            onToggle: toggle('failed'),
          },
        ]
      : []),
    {
      label: '开机自启',
      value: String(autoStart),
      active: filter === 'autoStart',
      onToggle: toggle('autoStart'),
    },
  ];
};
