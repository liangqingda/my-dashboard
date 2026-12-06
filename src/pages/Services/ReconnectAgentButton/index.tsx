/**
 * 本机 agent 行的操作按钮：在线时给「重启」，离线时换成「恢复连接 / 重新连接」。
 *
 * 「恢复连接」走中间件把本机 agent 拉起来；拉起后重新读一次服务状态。
 * 非本机模式没有拉起入口，只保留「重新连接」手动刷新。
 */

import { useState } from 'react';
import { Button, Group } from '@mantine/core';
import { IconPlayerPlay, IconRefresh, IconReload } from '@tabler/icons-react';
import { useDebouncedValue } from '@mantine/hooks';

import { restartAgent, startAgent, waitForAgentOnline } from '@/services/api';
import { useServices } from '@/services/hooks/useServices';
import { isLocalCapable } from '@/utils/app-mode';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import styles from './index.scss';

const ReconnectAgentButton = () => {
  const { agentOnline, busy, services, refreshing, refresh } = useServices();
  const [starting, setStarting] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [showRefreshActivity] = useDebouncedValue(refreshing, 200);

  const connect = async () => {
    setStarting(true);

    try {
      await startAgent();
      await refresh();
    } catch (err) {
      notify({
        title: '连接失败',
        message: getErrorMessage(err, '请稍后重试'),
        color: 'red',
      });
    } finally {
      setStarting(false);
    }
  };

  const restart = async () => {
    setRestarting(true);

    try {
      await restartAgent();
      /*
       * 重启后端口交接有短暂空窗，先等新 agent 健康检查通过再读状态，
       * 否则这次读取落在空窗上会被误判成离线，还得手动再点一次重连。
       */
      await waitForAgentOnline();
      await refresh();
      notify({
        title: 'agent 已重启',
        message: '已按最新服务清单与 agent 代码重新启动，服务状态已刷新',
        color: 'teal',
      });
    } catch (err) {
      notify({
        title: 'agent 重启失败',
        message: getErrorMessage(err, '请检查 agent 日志'),
        color: 'red',
      });
    } finally {
      setRestarting(false);
    }
  };

  // 在线、有服务正在操作或部署时不允许重启，否则会打断进行中的任务
  const restartBlocked =
    Object.keys(busy).length > 0 ||
    services.some((service) => service.deploying);

  if (agentOnline) {
    return (
      <Button
        aria-label="重启本机 agent"
        disabled={restartBlocked}
        leftSection={<IconReload size={14} />}
        loading={restarting}
        onClick={() => void restart()}
        size="xs"
        variant="light"
      >
        重启
      </Button>
    );
  }

  return (
    <Group gap="xs">
      {isLocalCapable() ? (
        <Button
          leftSection={<IconPlayerPlay size={14} />}
          loading={starting}
          onClick={() => void connect()}
          size="xs"
          variant="light"
        >
          恢复连接
        </Button>
      ) : null}
      <Button
        aria-busy={refreshing}
        aria-disabled={starting || refreshing}
        className={styles.refreshButton}
        disabled={starting}
        leftSection={
          <IconRefresh
            aria-hidden="true"
            className={showRefreshActivity ? styles.refreshing : undefined}
            size={14}
          />
        }
        onClick={() => void refresh()}
        size="xs"
        variant="subtle"
      >
        重新连接
      </Button>
    </Group>
  );
};

export default ReconnectAgentButton;
