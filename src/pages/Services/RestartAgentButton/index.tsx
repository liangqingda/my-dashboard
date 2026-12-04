/**
 * agent 行的「重启」按钮：重启本机 agent，成功后重新读一次服务状态。
 *
 * 原先挂在页面标题栏做图标按钮，现在跟着 agent 行走——它只对 agent 有意义，
 * 和这一行的在线状态放在一起，点的时候看到的就是被重启的那个东西。
 */

import { useState } from 'react';
import { Button } from '@mantine/core';
import { IconReload } from '@tabler/icons-react';

import { restartAgent } from '@/services/api';
import { useServices } from '@/services/hooks/useServices';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

const RestartAgentButton = () => {
  const { agentOnline, busy, refresh, services } = useServices();
  const [restarting, setRestarting] = useState(false);

  const handleRestart = async () => {
    setRestarting(true);

    try {
      await restartAgent();
      await refresh();
      notify({
        title: 'agent 已重启',
        message: '已加载最新配置和代码',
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

  // agent 不在线、有服务正在操作或部署时不允许重启，否则会打断进行中的任务
  const blocked =
    !agentOnline ||
    Object.keys(busy).length > 0 ||
    services.some((service) => service.deploying);

  return (
    <Button
      aria-label="重启本机 agent"
      disabled={blocked}
      leftSection={<IconReload size={14} />}
      loading={restarting}
      onClick={() => void handleRestart()}
      size="xs"
      variant="light"
    >
      重启
    </Button>
  );
};

export default RestartAgentButton;
