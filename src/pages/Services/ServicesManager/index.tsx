import type { ReactNode, TransitionEvent } from 'react';
import { Badge, Text } from '@mantine/core';

import ContentLoader from '@/components/feedback/ContentLoader';
import GroupHeader from '@/components/panels/GroupHeader';
import { useGroupBodyAnimation } from '@/hooks/useGroupBodyAnimation';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useServices } from '@/services/hooks/useServices';
import { cx } from '@/utils/cx';

import BuildButton from '../BuildButton';
import OfflineAlert from '../OfflineAlert';
import ReconnectAgentButton from '../ReconnectAgentButton';
import ServiceRow from '../ServiceRow';
import ServiceRowFrame from '../ServiceRowFrame';
import ServiceStatusPill from '../ServiceStatusPill';
import type { RuntimeRowKey, ServiceGroupKey } from '../types';
import {
  classifyService,
  matchesFilter,
  resolveRuntimeRows,
  runtimeRowVisible,
} from '../utils';

import type { ServicesManagerProps } from './types';

import frameStyles from '../ServiceRowFrame/index.scss';
import styles from './index.scss';

/**
 * 分组标题：与文件页分组同一颗 `GroupHeader`，这里只给文案
 */
const GROUP_LABELS: Record<ServiceGroupKey, string> = {
  runtime: '页面运行环境',
  registered: '登记服务',
};

/**
 * 运行时条目每行能做什么：宿主能重新构建、agent 能重启或重连，入口层交给 launchd，不给按钮。
 *
 * 只有这两行有操作——宿主的启停会连页面一起带走，入口层的转发脚本也是 launchd 管的，
 * 在页面上给按钮等于给自己挖坑。
 */
const renderActions = (key: RuntimeRowKey) => {
  if (key === 'host') {
    return <BuildButton />;
  }

  if (key === 'agent') {
    return <ReconnectAgentButton />;
  }

  return null;
};

/**
 * 服务列表分两组：页面运行环境（宿主 / agent / 入口，不归 `services.json` 管）
 * 与登记服务（`services.json` 里能启停的条目，含本站 dev 进程）。
 *
 * 分组交互与文件页分组保持一致：标题整行可点折叠、箭头随状态旋转、收放有高度过渡，
 * 段与段之间用分割线隔开；折叠状态只留在会话内，与文件页一样不持久化。
 *
 * 运行时条目没有启停——宿主停掉页面就没了，入口层由 launchd 托管；能做的只有
 * agent 重启 / 重连和宿主重新构建，按钮挂在各自那一行的右侧。
 */
const ServicesManager = ({
  agentOnline,
  filter,
  info,
  infoError,
}: ServicesManagerProps) => {
  const { services, loading, busy, start, stop, restart } = useServices();
  /** 分组折叠：会话内状态，两组共用同一份收起集合 */
  const { collapsedGroups, toggleGroup } = useGroupCollapse<ServiceGroupKey>();
  /** 分组段高度过渡：收起 / 展开按实测高度跑平滑动画 */
  const groupBodyAnimation = useGroupBodyAnimation(collapsedGroups, toggleGroup);

  /** 登记服务按当前筛选口径显隐；运行时条目用同一份筛选 */
  const visibleServices = services.filter((service) =>
    matchesFilter(classifyService(service), filter),
  );
  const visibleRuntimeRows = resolveRuntimeRows(
    info,
    agentOnline,
    infoError,
  ).filter((row) => runtimeRowVisible(row, filter));
  const visibleRuntimeCount = visibleRuntimeRows.length;
  /** 运行时被筛掉时整组隐藏，避免留一个空标题 */
  const runtimeGroupVisible = visibleRuntimeCount > 0;
  const emptyAfterFilter =
    !loading &&
    filter !== null &&
    visibleServices.length === 0 &&
    visibleRuntimeCount === 0;

  /** 只认高度过渡结束，避免段内其它属性的 transitionend 误触发提交 */
  const handleBodyTransitionEnd =
    (key: ServiceGroupKey) => (event: TransitionEvent<HTMLDivElement>) => {
      if (event.propertyName === 'max-height') {
        groupBodyAnimation.onBodyTransitionEnd(key);
      }
    };

  /** 一个分组段：标题整行可折叠，折叠态卸载前先跑完收起动画 */
  const renderGroup = (key: ServiceGroupKey, rows: ReactNode) => {
    const collapsed = collapsedGroups.has(key);

    return (
      <section className={styles.group} key={key}>
        <GroupHeader
          collapsed={collapsed}
          label={GROUP_LABELS[key]}
          onToggle={() => groupBodyAnimation.onToggleGroup(key)}
        />
        <div
          className={cx(styles.body, collapsed && styles.bodyCollapsed)}
          onTransitionEnd={handleBodyTransitionEnd(key)}
          ref={groupBodyAnimation.registerBody(key)}
          style={groupBodyAnimation.bodyStyle(key)}
        >
          {rows}
        </div>
      </section>
    );
  };

  return (
    <div className={styles.manager}>
      <OfflineAlert />
      <div aria-busy={loading} className={styles.list}>
        {loading ? <ContentLoader label="正在读取服务" /> : null}

        {runtimeGroupVisible &&
          renderGroup(
            'runtime',
            visibleRuntimeRows.map((row) => (
              // 兜底条目（读不到运行时信息）不给按钮：构建与重启都无从谈起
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
            )),
          )}

        {visibleServices.length > 0 &&
          renderGroup(
            'registered',
            visibleServices.map((service) => (
              <ServiceRow
                busy={busy}
                key={service.id}
                offline={!agentOnline}
                onRestart={restart}
                onStart={start}
                onStop={stop}
                service={service}
              />
            )),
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
