import { Badge, Text } from '@mantine/core';

import { useServices } from '@/services/hooks/useServices';

import BuildButton from '../BuildButton';
import OfflineAlert from '../OfflineAlert';
import RestartAgentButton from '../RestartAgentButton';
import ServiceRow from '../ServiceRow';
import ServiceRowFrame from '../ServiceRowFrame';
import ServiceStatusPill from '../ServiceStatusPill';
import type { RuntimeRowKey } from '../types';
import {
  classifyService,
  isOwnService,
  matchesFilter,
  resolveRuntimeRows,
  runtimeRowVisible,
} from '../utils';

import type { ServicesManagerProps } from './types';

import frameStyles from '../ServiceRowFrame/index.scss';
import styles from './index.scss';

/**
 * 运行时条目每行能做什么：宿主能重新构建、agent 能重启，入口层交给 launchd，不给按钮。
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
 * 服务列表：运行时三层与当前网站自身的 dev 进程一组，其它登记服务一组。
 *
 * 运行时条目没有启停——宿主停掉页面就没了，入口层由 launchd 托管；能做的只有
 * agent 重启和宿主重新构建，按钮挂在各自那一行的右侧。
 */
const ServicesManager = ({
  agentOnline,
  filter,
  info,
  infoError,
}: ServicesManagerProps) => {
  const { services, loading, busy, start, stop, restart, deploy } = useServices();

  /** 登记服务按当前筛选口径显隐；运行时条目用同一份筛选 */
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
            {visibleRuntimeRows.map((row) => (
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
                checks={row.checks}
                description={row.description}
                key={row.key}
                label={row.name}
                ports={row.ports}
                title={row.name}
              />
            ))}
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
