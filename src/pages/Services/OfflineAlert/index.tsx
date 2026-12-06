/**
 * 连接中断告警：agent 不可达、且首屏读取结束后，在列表上方提示数据可能已过期。
 * 告警只说明现状与限制；拉起 agent 的操作在「本机 agent」一行的重连按钮里。
 */

import { Alert, Text } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';

import { useServices } from '@/services/hooks/useServices';
import { isLocalCapable } from '@/utils/app-mode';

const OfflineAlert = () => {
  const { loading, agentOnline, error, lastUpdated } = useServices();

  if (loading || agentOnline) {
    return null;
  }

  return (
    <Alert
      color="yellow"
      icon={<IconAlertCircle size={18} />}
      title="本机服务连接中断"
    >
      {lastUpdated
        ? '以下为上次读取的数据，状态可能已变化。恢复连接后才能操作服务。'
        : '暂时无法读取服务状态，请尝试恢复连接。'}
      {error && (
        <Text mt={4} size="xs">
          {error}
        </Text>
      )}
      {!isLocalCapable() && (
        <Text mt={4} size="xs">
          当前页面没有连上本机接口，本机服务的状态读不到。
        </Text>
      )}
    </Alert>
  );
};

export default OfflineAlert;
