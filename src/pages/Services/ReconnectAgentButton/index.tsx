/**
 * 离线后的重连入口：agent 不可达时挂在标题栏 actions，在线时不挂载。
 *
 * 「恢复连接」走中间件把本机 agent 拉起来；拉起后重新读一次服务状态。
 * 非本机模式没有拉起入口，只保留「重新连接」手动刷新。
 */

import { useState } from 'react';
import { Button, Group } from '@mantine/core';
import { IconPlayerPlay, IconRefresh } from '@tabler/icons-react';
import { useDebouncedValue } from '@mantine/hooks';

import { startAgent } from '@/services/api';
import { useServices } from '@/services/hooks/useServices';
import { isLocalCapable } from '@/utils/app-mode';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import styles from './index.scss';

const ReconnectAgentButton = () => {
  const { refreshing, refresh } = useServices();
  const [starting, setStarting] = useState(false);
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
