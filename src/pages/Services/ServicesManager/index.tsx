import { Text } from '@mantine/core';

import { useServices } from '@/services/hooks/useServices';

import OfflineAlert from '../OfflineAlert';
import RuntimeRows from '../RuntimeRows';
import ServiceRow from '../ServiceRow';
import {
  classifyService,
  matchesFilter,
  resolveRuntimeRows,
  runtimeRowVisible,
} from '../utils';

import type { ServicesManagerProps } from './types';

import styles from './index.scss';

const ServicesManager = ({
  agentOnline,
  filter,
  info,
  infoError,
}: ServicesManagerProps) => {
  const { services, loading, busy, start, stop, restart, deploy } = useServices();

  /** 登记服务按当前筛选口径显隐；运行时条目在 RuntimeRows 内各自过滤 */
  const visibleServices = services.filter((service) =>
    matchesFilter(classifyService(service), filter),
  );
  /** 空态判定要两类条目一起算：运行时还有可见条目时，不显示「无符合条目」 */
  const visibleRuntimeCount = resolveRuntimeRows(info, agentOnline, infoError).filter(
    (row) => runtimeRowVisible(row, filter),
  ).length;
  const emptyAfterFilter =
    !loading &&
    filter !== null &&
    visibleServices.length === 0 &&
    visibleRuntimeCount === 0;

  return (
    <div className={styles.manager}>
      <OfflineAlert />
      <div aria-busy={loading} className={styles.list}>
        {loading && <Text className={styles.empty}>正在读取服务…</Text>}
        <RuntimeRows filter={filter} info={info} infoError={infoError} />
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
        {emptyAfterFilter && (
          <Text c="dimmed" className={styles.empty}>
            没有符合当前筛选的条目。
          </Text>
        )}
        {visibleServices.map((service) => (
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
