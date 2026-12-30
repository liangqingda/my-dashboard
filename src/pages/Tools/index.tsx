/**
 * 工具页：集中放置一次性命令入口——装真机、跑构建这类点一下就执行的工具动作。
 *
 * 命令清单来自后端注册表（`server/tools/registry.ts`），页面只按 id 触发；
 * 后续新增 app 安装或别的工具动作，往注册表补一条，页面分组自动带出来。
 * 命令是一次性跑完即退出的子进程，非常驻服务，状态跟踪与服务页分开。
 *
 * 触发是「起进程 + 回一条运行记录」，进度靠轮询：弹窗只是这份日志的一扇窗，
 * 关掉它命令照跑、卡片上的安装按钮继续转圈（运行状态由 `useToolRuns` 在页面这一层持有）。
 */

import { useEffect, useMemo, useState } from 'react';
import type { TransitionEvent } from 'react';
import { Alert, Text } from '@mantine/core';

import ContentLoader from '@/components/feedback/ContentLoader';
import GroupHeader from '@/components/panels/GroupHeader';
import type { ToolEntry, ToolGroupKey } from '@/contracts/tools';
import { useGroupBodyAnimation } from '@/hooks/useGroupBodyAnimation';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { isLocalCapable } from '@/utils/app-mode';
import { cx } from '@/utils/cx';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

import { GROUP_LABELS } from './constants';
import { useTools } from './hooks/useTools';
import { useToolRuns } from './hooks/useToolRuns';
import ToolCard from './ToolCard';
import ToolRunModal from './ToolRunModal';

import styles from './index.scss';

/** 日志弹窗看的是哪一条：安装进度跟着正在跑的那条，最近一次日志翻的是上一次 */
type LogView = {
  /** 命令 id */
  toolId: string;
  /** `live` 是刚点出来的这次安装，`last` 是卡片上的日志按钮 */
  mode: 'live' | 'last';
};

const Tools = () => {
  const { tools, loading, error, refresh } = useTools();
  const { loadingLastId, runs, start, loadLast } = useToolRuns(tools);

  /** 弹窗看的是哪条命令哪一档；关窗只翻 `opened`，留下它给退场动画继续用 */
  const [logView, setLogView] = useState<LogView | null>(null);
  const [logOpened, setLogOpened] = useState(false);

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

  /** 后端单飞：有一条在跑，其它卡片的安装入口一起禁用 */
  const runningToolId =
    Object.values(runs).find((run) => run.status === 'running')?.toolId ?? null;

  const { collapsedGroups, toggleGroup } = useGroupCollapse<ToolGroupKey>();
  const groupBodyAnimation = useGroupBodyAnimation(collapsedGroups, toggleGroup);

  /** 只认高度过渡结束，避免段内其它属性的 transitionend 误触发提交 */
  const handleBodyTransitionEnd =
    (key: ToolGroupKey) => (event: TransitionEvent<HTMLDivElement>) => {
      if (event.propertyName === 'max-height') {
        groupBodyAnimation.onBodyTransitionEnd(key);
      }
    };

  /** 点卡片或右上角安装按钮：先开进度弹窗再触发，命令一起来日志就有落处 */
  const handleInstall = (entry: ToolEntry) => {
    const trigger = async () => {
      setLogView({ mode: 'live', toolId: entry.id });
      setLogOpened(true);

      try {
        await start(entry.id);
      } catch (err) {
        /* 触发就没起来（另一条在跑、后端报错、网络不通）：收回空窗并说清原因 */
        setLogOpened(false);
        notify({
          autoClose: false,
          color: 'red',
          message: getErrorMessage(err, '触发安装失败'),
          title: '安装未触发',
        });
      }
    };

    void trigger();
  };

  /** 点日志按钮：内存里已有记录就直接开，没有再去后端捞最近一次 */
  const handleOpenLog = (entry: ToolEntry) => {
    setLogView({ mode: 'last', toolId: entry.id });
    setLogOpened(true);

    if (!Object.hasOwn(runs, entry.id)) {
      void loadLast(entry.id);
    }
  };

  const viewedEntry =
    logView === null ? undefined : tools.find((item) => item.id === logView.toolId);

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
    /* 整页高度占满视口、命令多到放不下时在凹槽内部滚：与英语、文件、PG 这些页面同一档骨架 */
    <MenuContentLayout fill title="工具">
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
                      anotherRunning={
                        runningToolId !== null && runningToolId !== entry.id
                      }
                      entry={entry}
                      key={entry.id}
                      onInstall={() => handleInstall(entry)}
                      onOpenLog={() => handleOpenLog(entry)}
                      run={runs[entry.id]}
                      running={runningToolId === entry.id}
                    />
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {viewedEntry === undefined || logView === null ? null : (
        <ToolRunModal
          /* 刚点安装时记录还在路上（触发请求一回来就有）：这一小段按「读日志」转圈，不出空态 */
          loading={
            loadingLastId === logView.toolId ||
            (logView.mode === 'live' && !Object.hasOwn(runs, logView.toolId))
          }
          onClose={() => setLogOpened(false)}
          opened={logOpened}
          run={runs[logView.toolId]}
          title={`${viewedEntry.title} · ${logView.mode === 'live' ? '安装进度' : '最近一次日志'}`}
        />
      )}
    </MenuContentLayout>
  );
};

export default Tools;
