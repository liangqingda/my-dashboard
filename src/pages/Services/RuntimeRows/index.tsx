import { useEffect, useMemo } from 'react';
import { Badge, Group } from '@mantine/core';

import { useServices } from '@/services/hooks/useServices';
import { onPageRefresh } from '@/utils/page-refresh';

import { useRuntimeInfo } from '../hooks/useRuntimeInfo';
import ServiceRowFrame from '../ServiceRowFrame';
import ServiceStatusPill from '../ServiceStatusPill';
import { toRuntimeRows, toRuntimeUnavailableRow } from '../utils';

import styles from './index.scss';

/**
 * 运行时条目：页面宿主 / 本机 agent / 入口层，排在已登记服务之前。
 *
 * 这三条没有启停按钮——宿主停掉页面就没了，agent 的重启入口在标题栏，
 * 入口层由 launchd 托管。这里只如实展示它们现在的状态。
 */
const RuntimeRows = () => {
  const { agentOnline } = useServices();
  const { info, error, refresh } = useRuntimeInfo();

  // 标题栏刷新按钮：与服务列表各订一份，点一次两批数据并行取
  useEffect(() => onPageRefresh(refresh), [refresh]);

  const rows = useMemo(() => {
    if (info) {
      return toRuntimeRows(info, agentOnline);
    }

    return error ? [toRuntimeUnavailableRow(error)] : [];
  }, [info, agentOnline, error]);

  return rows.map((row) => (
    <ServiceRowFrame
      badges={
        <>
          <Badge color="gray" size="xs" variant="light">
            运行时
          </Badge>
          <ServiceStatusPill compact view={row.status} />
        </>
      }
      description={row.description}
      key={row.key}
      label={row.name}
      ports={row.ports}
      title={row.name}
    >
      {row.checks.length > 0 ? (
        <Group className={styles.checks} gap={6}>
          {row.checks.map((check) => (
            <Badge
              color={check.ok ? 'teal' : 'gray'}
              key={check.label}
              size="xs"
              variant={check.ok ? 'light' : 'outline'}
            >
              {check.label}
            </Badge>
          ))}
        </Group>
      ) : null}
    </ServiceRowFrame>
  ));
};

export default RuntimeRows;
