import { Text } from '@mantine/core';

import FreeTable from '@/components/tables/FreeTable';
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

const COLSPAN = 4;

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

  const serviceRows = (list: typeof ownServices) =>
    list.map((service) => (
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
    ));

  return (
    <div className={styles.manager}>
      <OfflineAlert />
      <FreeTable className={styles.table} stickyHeader={false}>
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th>名称</FreeTable.Th>
            <FreeTable.Th>说明</FreeTable.Th>
            <FreeTable.Th>端口</FreeTable.Th>
            <FreeTable.ActionTh>操作</FreeTable.ActionTh>
          </FreeTable.Tr>
        </FreeTable.Thead>
        <FreeTable.Tbody>
          {loading && (
            <FreeTable.Tr>
              <FreeTable.Td colSpan={COLSPAN}>
                <Text className={styles.empty}>正在读取服务…</Text>
              </FreeTable.Td>
            </FreeTable.Tr>
          )}

          {ownGroupVisible && (
            <>
              <FreeTable.Tr className={styles.groupRow}>
                <FreeTable.Td className={styles.groupTitle} colSpan={COLSPAN}>
                  本站服务
                </FreeTable.Td>
              </FreeTable.Tr>
              <RuntimeRows filter={filter} info={info} infoError={infoError} />
              {serviceRows(ownServices)}
            </>
          )}

          {externalServices.length > 0 && (
            <>
              <FreeTable.Tr className={styles.groupRow}>
                <FreeTable.Td className={styles.groupTitle} colSpan={COLSPAN}>
                  其它登记服务
                </FreeTable.Td>
              </FreeTable.Tr>
              {serviceRows(externalServices)}
            </>
          )}

          {!loading && agentOnline && services.length === 0 && (
            <FreeTable.Tr>
              <FreeTable.Td colSpan={COLSPAN}>
                <Text c="dimmed" className={styles.empty}>
                  暂无已登记的服务。
                </Text>
              </FreeTable.Td>
            </FreeTable.Tr>
          )}
          {!loading && !agentOnline && services.length === 0 && (
            <FreeTable.Tr>
              <FreeTable.Td colSpan={COLSPAN}>
                <Text c="dimmed" className={styles.empty}>
                  恢复连接后显示服务列表。
                </Text>
              </FreeTable.Td>
            </FreeTable.Tr>
          )}
          {emptyAfterFilter && (
            <FreeTable.Tr>
              <FreeTable.Td colSpan={COLSPAN}>
                <Text c="dimmed" className={styles.empty}>
                  没有符合当前筛选的条目。
                </Text>
              </FreeTable.Td>
            </FreeTable.Tr>
          )}
        </FreeTable.Tbody>
      </FreeTable>
    </div>
  );
};

export default ServicesManager;
