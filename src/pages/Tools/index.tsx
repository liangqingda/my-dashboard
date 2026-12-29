/**
 * 工具页：集中放置一次性命令入口——装真机、跑构建这类点一下就执行的工具动作。
 *
 * 命令清单来自后端注册表（`server/tools/registry.ts`），页面只按 id 触发；
 * 后续新增 app 安装或别的工具动作，往注册表补一条，页面分组自动带出来。
 * 命令是一次性跑完即退出的子进程，非常驻服务，状态跟踪与服务页分开。
 */

import { useEffect, useMemo, useState } from 'react';
import type { TransitionEvent } from 'react';
import { Alert, Text } from '@mantine/core';

import ContentLoader from '@/components/feedback/ContentLoader';
import GroupHeader from '@/components/panels/GroupHeader';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import type { ToolEntry, ToolGroupKey } from '@/contracts/tools';
import { useGroupBodyAnimation } from '@/hooks/useGroupBodyAnimation';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { cx } from '@/utils/cx';
import { isLocalCapable } from '@/utils/app-mode';
import { onPageRefresh } from '@/utils/page-refresh';

import ToolCard from './ToolCard';
import { GROUP_LABELS } from './constants';
import { useTools } from './hooks/useTools';

import styles from './index.scss';

const Tools = () => {
  const { tools, loading, error, refresh } = useTools();
  /** 当前正在跑的命令 id：这期间其它命令按钮禁用（后端同样单飞） */
  const [runningId, setRunningId] = useState<string | null>(null);

  useEffect(() => onPageRefresh(refresh), [refresh]);

  /** 按分组归置命令：注册表新增分组时，这里照样按组渲染 */
  const groups = useMemo(() => {
    const byGroup = new Map<ToolGroupKey, ToolEntry[]>();

    tools.forEach((entry) => {
      const list = byGroup.get(entry.group) ?? [];

      byGroup.set(entry.group, [...list, entry]);
    });

    return [...byGroup.entries()];
  }, [tools]);

  const { collapsedGroups, toggleGroup } = useGroupCollapse<ToolGroupKey>();
  const groupBodyAnimation = useGroupBodyAnimation(collapsedGroups, toggleGroup);

  /** 只认高度过渡结束，避免段内其它属性的 transitionend 误触发提交 */
  const handleBodyTransitionEnd =
    (key: ToolGroupKey) => (event: TransitionEvent<HTMLDivElement>) => {
      if (event.propertyName === 'max-height') {
        groupBodyAnimation.onBodyTransitionEnd(key);
      }
    };

  if (!isLocalCapable()) {
    return (
      <MenuContentLayout title="工具">
        <Alert color="gray" title="当前宿主没有本机接口">
          工具命令只能在带本机中间件的本机上执行，纯静态托管下不可用。
        </Alert>
      </MenuContentLayout>
    );
  }

  return (
    <MenuContentLayout title="工具">
      <div className={styles.board}>
        {loading ? <ContentLoader label="正在读取工具命令" /> : null}

        {!loading && error ? (
          <Alert color="red" title="读取失败">
            {error}
          </Alert>
        ) : null}

        {!loading && !error && groups.length === 0 ? (
          <Text c="dimmed" className={styles.empty}>
            暂无工具命令。
          </Text>
        ) : null}

        {groups.map(([group, entries]) => {
          const collapsed = collapsedGroups.has(group);

          return (
            <section className={styles.group} key={group}>
              <GroupHeader
                collapsed={collapsed}
                label={GROUP_LABELS[group]}
                onToggle={() => toggleGroup(group)}
              />
              <div
                className={cx(styles.body, collapsed && styles.bodyCollapsed)}
                onTransitionEnd={handleBodyTransitionEnd(group)}
                ref={groupBodyAnimation.registerBody(group)}
                style={groupBodyAnimation.bodyStyle(group)}
              >
                <div className={styles.cards}>
                  {entries.map((entry) => (
                    <ToolCard
                      anotherRunning={runningId !== null && runningId !== entry.id}
                      entry={entry}
                      key={entry.id}
                      onEnd={() => setRunningId(null)}
                      onStart={(id) => setRunningId(id)}
                      running={runningId === entry.id}
                    />
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </MenuContentLayout>
  );
};

export default Tools;
