import { useMemo } from 'react';
import { Badge, Group } from '@mantine/core';

import { useServices } from '@/services/hooks/useServices';
import type { RuntimeInfo } from '@/services/types';

import BuildButton from '../BuildButton';
import RestartAgentButton from '../RestartAgentButton';
import ServiceRowFrame from '../ServiceRowFrame';
import ServiceStatusPill from '../ServiceStatusPill';
import type { RuntimeRowKey, ServiceFilter } from '../types';
import {
  resolveRuntimeRows,
  runtimeRowVisible,
} from '../utils';

import frameStyles from '../ServiceRowFrame/index.scss';
import styles from './index.scss';

/**
 * 每行能做什么：宿主能重新构建、agent 能重启，入口层交给 launchd，不给按钮。
 *
 * 只有这两行有操作——宿主的启停会连页面一起带走，入口层的转发脚本也是 launchd 管的，
 * 在页面上给按钮等于给自己挖坑。
 */
const renderActions = (key: RuntimeRowKey) => {
  if (key === 'host') {
    return <BuildButton />;
  }

  if (key === 'agent') {
    return <RestartAgentButton />;
  }

  return null;
};

/**
 * 运行时条目：页面宿主 / 本机 agent / 入口层，排在已登记服务之前。
 *
 * 这三条没有启停——宿主停掉页面就没了，入口层由 launchd 托管；能做的只有
 * agent 重启和宿主重新构建，按钮挂在各自那一行的右侧。
 */
const RuntimeRows = ({
  filter,
  info,
  infoError,
}: {
  filter: ServiceFilter;
  info: RuntimeInfo | null;
  infoError: string | null;
}) => {
  const { agentOnline } = useServices();

  const rows = useMemo(
    () =>
      resolveRuntimeRows(info, agentOnline, infoError).filter((row) =>
        runtimeRowVisible(row, filter),
      ),
    [info, infoError, agentOnline, filter],
  );

  return rows.map((row) => (
    // 兜底条目不给按钮：宿主都没探到，构建与重启都无从谈起
    <ServiceRowFrame
      actions={info ? renderActions(row.key) : null}
      badges={
        <>
          <Badge color="gray" size="xs" variant="light">
            运行时
          </Badge>
          {row.autoStart && (
            <span className={frameStyles.autoStart}>开机自启</span>
          )}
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
