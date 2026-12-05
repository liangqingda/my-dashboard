/**
 * 服务页：展示并启停本机所有已登记服务。
 */

import { useEffect, useMemo, useState } from 'react';

import { useServices } from '@/services/hooks/useServices';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { onPageRefresh } from '@/utils/page-refresh';

import QuickCommands from './QuickCommands';
import ReconnectAgentButton from './ReconnectAgentButton';
import ServicesManager from './ServicesManager';
import { useRuntimeInfo } from './hooks/useRuntimeInfo';
import type { ServiceFilter } from './types';
import {
  classifyRuntimeInfo,
  classifyService,
  describeServiceStats,
} from './utils';

const Services = () => {
  const { services, agentOnline, lastUpdated, refresh } = useServices();
  const { info, error, refresh: refreshRuntime } = useRuntimeInfo();
  /** 标题栏筛选：单选切换，再点当前项取消 */
  const [filter, setFilter] = useState<ServiceFilter>(null);

  /**
   * 页面头部「刷新当前页面」按钮：与页面自身 refresh 共用一条路径（进行中的请求会合并），
   * 把 Promise 交给订阅方，标题栏按钮才能等取数结束再提示结果。
   */
  useEffect(() => onPageRefresh(refresh), [refresh]);
  useEffect(() => onPageRefresh(refreshRuntime), [refreshRuntime]);

  /** 两类条目（登记服务 + 运行时）的归类口径，统计与列表筛选共用一份 */
  const categories = useMemo(
    () => [
      ...services.map(classifyService),
      ...classifyRuntimeInfo(info, agentOnline),
    ],
    [services, info, agentOnline],
  );

  const toggleFilter = (next: Exclude<ServiceFilter, null>) =>
    setFilter((current) => (current === next ? null : next));

  return (
    <MenuContentLayout
      actions={
        <>
          <QuickCommands />
          {agentOnline ? undefined : <ReconnectAgentButton />}
        </>
      }
      stats={describeServiceStats({
        agentOnline,
        categories,
        filter,
        lastUpdated,
        onToggle: toggleFilter,
        serviceCount: services.length,
      })}
      title="服务"
    >
      <ServicesManager
        agentOnline={agentOnline}
        filter={filter}
        info={info}
        infoError={error}
      />
    </MenuContentLayout>
  );
};

export default Services;
