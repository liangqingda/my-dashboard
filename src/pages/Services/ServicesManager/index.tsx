import { Text } from '@mantine/core';

import { useServices } from '@/services/hooks/useServices';

import OfflineAlert from '../OfflineAlert';
import RuntimeRows from '../RuntimeRows';
import ServiceRow from '../ServiceRow';
import {
  classifyService,
  isOwnService,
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
  /** 本站自身的 dev 进程与运行时三层归一组，其余登记服务归另一组 */
  const ownServices = visibleServices.filter(isOwnService);
  const externalServices = visibleServices.filter(
    (service) => !isOwnService(service),
  );
  /** 空态判定要两类条目一起算：运行时还有可见条目时，不显示「无符合条目」 */
  const visibleRuntimeRows = resolveRuntimeRows(info, agentOnline, infoError).filter(
    (row) => runtimeRowVisible(row, filter),
  );
  const visibleRuntimeCount = visibleRuntimeRows.length;
  /** 本站组在运行时全被筛掉、且自身 dev 也不可见时，整组隐藏，避免孤立标题 */
  const ownGroupVisible = visibleRuntimeCount > 0 || ownServices.length > 0;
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

        {ownGroupVisible && (
          <section className={styles.group}>
            <Text className={styles.groupTitle}>本站服务</Text>
            <RuntimeRows filter={filter} info={info} infoError={infoError} />
            {ownServices.map((service) => (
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
          </section>
        )}

        {externalServices.length > 0 && (
          <section className={styles.group}>
            <Text className={styles.groupTitle}>其它登记服务</Text>
            {externalServices.map((service) => (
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
          </section>
        )}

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
      </div>
    </div>
  );
};

export default ServicesManager;
