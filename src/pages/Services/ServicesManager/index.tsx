import { Group, Text } from '@mantine/core';

import { useServices } from '@/services/hooks/useServices';

import OfflineAlert from '../OfflineAlert';
import ServiceActivity from '../ServiceActivity';
import ServiceRow from '../ServiceRow';
import QuickCommands from '../QuickCommands';
import RuntimeRows from '../RuntimeRows';

import styles from './index.scss';

const ServicesManager = () => {
  const { services, loading, agentOnline, busy, start, stop, restart, deploy } =
    useServices();

  return (
    <div className={styles.manager}>
      <OfflineAlert />
      <Group gap="xs" justify="flex-end">
        <ServiceActivity />
        <QuickCommands />
      </Group>
      <div aria-busy={loading} className={styles.list}>
        {loading && <Text className={styles.empty}>正在读取服务…</Text>}
        <RuntimeRows />
        {!loading && agentOnline && services.length === 0 && (
          <Text c="dimmed" className={styles.empty}>
            暂无已登记的服务。
          </Text>
        )}
        {!loading && !agentOnline && services.length === 0 && (
          <Text c="dimmed" className={styles.empty}>
            恢复连接后显示服务列表。
          </Text>
        )}
        {services.map((service) => (
          <ServiceRow
            busy={busy}
            key={service.id}
            offline={!agentOnline}
            onDeploy={deploy}
            onRestart={restart}
            onStart={start}
            onStop={stop}
            service={service}
          />
        ))}
      </div>
    </div>
  );
};

export default ServicesManager;
