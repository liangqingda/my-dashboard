/**
 * 服务页的归类、汇总与筛选纯函数：两类条目（登记服务 + 运行时）共用一份口径，
 * 不依赖前端别名，便于原生 Node 单测。
 */
import type {
  RuntimeRowView,
  ServiceCategory,
  ServiceFilter,
} from '../types';

/** 归类所需的登记服务字段，类型收窄在本页契约内，不跨层依赖服务类型 */
type ClassifiableService = Pick<ServiceCategory, 'running' | 'autoStart'> & {
  build: 'ok' | 'fail' | 'starting' | 'stopped' | 'unknown';
  deployOutcome: 'success' | 'failed' | null;
  /** 工作台自身：不可单独停止，停掉当前页面就打不开 */
  canStop: boolean;
};

/** 已登记服务 → 归类口径：运行 / 异常 / 开机自启 */
export const classifyService = (
  service: ClassifiableService,
): ServiceCategory => ({
  running: service.running,
  failed: service.build === 'fail' || service.deployOutcome === 'failed',
  autoStart: service.autoStart,
});

/** 登记服务是否属于本站自身（工作台 dev 进程），与外部登记服务分组区分 */
export const isOwnService = (service: Pick<ClassifiableService, 'canStop'>) =>
  !service.canStop;

/** 运行时条目 → 归类口径：徽标绿 / 警告算运行，红 / 灰算停止；红算异常 */
export const classifyRuntimeRow = (row: RuntimeRowView): ServiceCategory => ({
  running: row.status.tone === 'ok' || row.status.tone === 'warn',
  failed: row.status.tone === 'danger',
  autoStart: row.autoStart,
});

/**
 * 列表条目的汇总数字：一次遍历同时数四个口径。
 * 已登记服务与运行时条目都纳入运行 / 停止 / 自启统计；异常只来自登记服务。
 */
export const summarizeCategories = (
  categories: ServiceCategory[],
): {
  /** 条目总数 */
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

  for (const category of categories) {
    if (category.running) {
      running += 1;
    }

    if (category.failed) {
      failed += 1;
    }

    if (category.autoStart) {
      autoStart += 1;
    }
  }

  return { total: categories.length, running, failed, autoStart };
};

/** 一条条目是否命中当前筛选口径；`null` 表示不筛选，全部通过 */
export const matchesFilter = (
  category: ServiceCategory,
  filter: ServiceFilter,
): boolean => {
  if (filter === null || filter === 'registered') {
    return true;
  }

  switch (filter) {
    case 'running':
      return category.running;
    case 'stopped':
      return !category.running;
    case 'failed':
      return category.failed;
    case 'autoStart':
      return category.autoStart;
  }
};

/** 兜底不可用条目（读不到运行时信息）不参与状态筛选，始终保留说明 */
export const isRuntimeUnavailableRow = (row: RuntimeRowView): boolean =>
  row.status.label === '不可用';

/**
 * 运行时条目是否在当前筛选下可见：
 * 兜底不可用条目始终可见；「登记服务」态只看登记服务，运行时条目整体隐藏。
 */
export const runtimeRowVisible = (
  row: RuntimeRowView,
  filter: ServiceFilter,
): boolean =>
  filter === 'registered'
    ? isRuntimeUnavailableRow(row)
    : matchesFilter(classifyRuntimeRow(row), filter);
