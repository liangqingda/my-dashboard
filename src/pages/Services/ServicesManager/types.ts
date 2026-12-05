/**
 * 服务列表编排层的 props：数据与筛选口径由页面层持有，这里只排两类条目。
 */

import type { RuntimeInfo } from '@/services/types';

import type { ServiceFilter } from '../types';

export type ServicesManagerProps = {
  /** 本机 agent 是否可达 */
  agentOnline: boolean;
  /** 当前选中的列表筛选口径；`null` 为不筛选 */
  filter: ServiceFilter;
  /** 运行时信息快照；读不到为 null */
  info: RuntimeInfo | null;
  /** 运行时信息读取失败的原因；成功一次即清空 */
  infoError: string | null;
};
