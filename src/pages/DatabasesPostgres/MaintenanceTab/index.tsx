/**
 * 运维视图：实例指标、表健康 / 索引 / 锁（见 `HealthTables`）、扩展、执行日志。
 *
 * 只有两处会写：手动 pg_dump 快照、装扩展；VACUUM 之类按表做，在结构页的「表操作」里。
 * 写动作只在管理档放行，且都走 `/backup` 或 `/execute`，不在这里另开一套。
 */

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Badge, Button, Group, ScrollArea, Text } from '@mantine/core';
import { IconDatabaseExport, IconRefresh } from '@tabler/icons-react';

import ContentLoader from '@/components/feedback/ContentLoader';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import ConfirmModal from '@/components/modals/ConfirmModal';
import { useMounted } from '@/hooks/useMounted';
import { copyText } from '@/utils/clipboard';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

import { LOG_LIMIT } from '../constants';
import HealthTables from '../HealthTables';
import { useDbMaintenance } from '../hooks/useDbMaintenance';
import LogPanel from '../LogPanel';
import type { DbMode } from '../types';
import { identifierOf } from '../utils';
import { createDbBackup, runDbExecute } from '../utils/api';

import styles from './index.scss';

type MaintenanceTabProps = {
  /** 当前库 */
  database: string;
  /** 当前档位：快照与装扩展要管理档 */
  mode: DbMode;
};

/** 指标一格：标签 + 值 + 可选注脚（纯拼装，不单独成型为组件） */
const metricOf = (label: string, value: string, hint?: string): ReactNode => (
  <div className={styles.metric} key={label}>
    <Text c="dimmed" size="xs">
      {label}
    </Text>
    <Text className={styles.metricValue}>{value}</Text>
    {hint ? (
      <Text c="dimmed" size="xs">
        {hint}
      </Text>
    ) : null}
  </div>
);

const MaintenanceTab = ({ database, mode }: MaintenanceTabProps) => {
  const { entries, error, health, loading, reload } = useDbMaintenance(database, LOG_LIMIT);
  const mounted = useMounted();
  const [backing, setBacking] = useState(false);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [installing, setInstalling] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => onPageRefresh(reload), [reload]);

  const canAdmin = mode === 'admin';

  const refresh = () => {
    void reload().catch(() => {
      // 失败已经落进 error
    });
  };

  const backup = async () => {
    setBacking(true);
    setActionError(null);

    try {
      const payload = await createDbBackup(database, 'admin');

      if (!mounted.current) {
        return;
      }

      setLastBackup(payload.snapshot.path);
      notify({ color: 'teal', message: `快照已生成：${payload.snapshot.path}` });
      await reload();
    } catch (caught) {
      if (!mounted.current) {
        return;
      }

      const message = caught instanceof Error ? caught.message : '备份失败';

      setActionError(message);
      notify({ color: 'red', message });
    } finally {
      if (mounted.current) {
        setBacking(false);
      }
    }
  };

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);

    notify({
      color: ok ? 'teal' : 'red',
      message: ok ? `已复制${label}` : '复制失败：浏览器没给剪贴板权限',
    });
  };

  const install = async () => {
    if (!installing) {
      return;
    }

    setRunning(true);
    setActionError(null);

    try {
      await runDbExecute(
        database,
        `create extension if not exists ${identifierOf(installing)}`,
        'admin',
      );

      if (!mounted.current) {
        return;
      }

      notify({ color: 'teal', message: `已装扩展 ${installing}` });
      setInstalling(null);
      await reload();
    } catch (caught) {
      if (mounted.current) {
        setActionError(caught instanceof Error ? caught.message : '安装扩展失败');
      }
    } finally {
      if (mounted.current) {
        setRunning(false);
      }
    }
  };

  let body: ReactNode;

  if (health) {
    body = (
      <>
        <section className={styles.metrics}>
          {metricOf('库体积', health.sizePretty, database)}
          {metricOf(
            '缓存命中率',
            `${(health.cacheHitRate * 100).toFixed(2)}%`,
            '越高越好，低于 99% 多半在大量读盘',
          )}
          {metricOf(
            '提交事务',
            health.commits.toLocaleString('zh-CN'),
            `回滚 ${health.rollbacks.toLocaleString('zh-CN')}`,
          )}
          {metricOf('临时文件', health.tempPretty, '排序 / 哈希落到磁盘的量')}
          {metricOf('死锁', String(health.deadlocks), '启动以来累计')}
          {metricOf('用户表', String(health.tables.length))}
        </section>
        <HealthTables health={health} onCopy={(sql, label) => void copy(sql, label)} />
        <section className={styles.section}>
          <Text className={styles.sectionTitle} size="sm">
            {`扩展 · 已装 ${health.installedExtensions.length}`}
          </Text>
          <Group gap={6}>
            {health.installedExtensions.map((name) => (
              <Badge key={name} size="sm" variant="default">
                {name}
              </Badge>
            ))}
          </Group>
          {health.availableExtensions.length > 0 ? (
            <div className={styles.available}>
              <Text c="dimmed" size="xs">
                {`可装未装 · ${health.availableExtensions.length}`}
              </Text>
              <Group gap={4}>
                {health.availableExtensions.map((name) => (
                  <Button
                    disabled={!canAdmin}
                    key={name}
                    onClick={() => {
                      setActionError(null);
                      setInstalling(name);
                    }}
                    size="compact-xs"
                    variant="default"
                  >
                    {`+ ${name}`}
                  </Button>
                ))}
              </Group>
            </div>
          ) : null}
        </section>
        <section className={styles.section}>
          <Group justify="space-between" wrap="nowrap">
            <Text className={styles.sectionTitle} size="sm">
              {`执行日志 · 最近 ${entries.length} 条`}
            </Text>
            <Text c="dimmed" size="xs">
              ~/.config/my-dashboard/db-log.jsonl
            </Text>
          </Group>
          <LogPanel entries={entries} />
        </section>
      </>
    );
  } else if (loading) {
    body = <ContentLoader label="正在读取实例状态" />;
  } else {
    body = <FreeEmpty message="还没有读到实例状态" />;
  }

  return (
    <div className={styles.tab}>
      <Group className={styles.header} justify="space-between" wrap="nowrap">
        <Group gap={8} wrap="nowrap">
          <Text size="sm">实例健康</Text>
          <Text c="dimmed" size="xs">
            {canAdmin ? '管理档' : '快照与装扩展需要管理档'}
          </Text>
        </Group>
        <Group gap={4} wrap="nowrap">
          <Button
            disabled={!canAdmin}
            leftSection={<IconDatabaseExport size={14} stroke={1.9} />}
            loading={backing}
            onClick={() => void backup()}
            size="compact-xs"
            variant="default"
          >
            做一次快照
          </Button>
          <Button
            leftSection={<IconRefresh size={14} stroke={1.9} />}
            onClick={refresh}
            size="compact-xs"
            variant="default"
          >
            刷新
          </Button>
        </Group>
      </Group>
      {error ? (
        <Alert color="red" title="读取失败" variant="light">
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm">{error}</Text>
            <Button onClick={refresh} size="xs" variant="white">
              重试
            </Button>
          </Group>
        </Alert>
      ) : null}
      {actionError && !installing ? (
        <Alert color="red" title="操作失败" variant="light">
          <Text size="sm">{actionError}</Text>
        </Alert>
      ) : null}
      {lastBackup ? (
        <Alert color="teal" title="快照已生成" variant="light">
          <Text className={styles.path} size="xs">
            {lastBackup}
          </Text>
        </Alert>
      ) : null}
      <ScrollArea className={styles.scroll} offsetScrollbars type="hover">
        <div className={styles.body}>{body}</div>
      </ScrollArea>
      <ConfirmModal
        confirmLabel="安装"
        description={
          <div className={styles.confirmBody}>
            <Text size="sm">
              {`在 ${database} 里执行 create extension if not exists ${identifierOf(installing ?? '')}；有些扩展要求预装二进制或写 shared_preload_libraries。`}
            </Text>
            {actionError ? (
              <Alert color="red" title="没有装上" variant="light">
                <Text size="sm">{actionError}</Text>
              </Alert>
            ) : null}
          </div>
        }
        loading={running}
        onCancel={() => setInstalling(null)}
        onConfirm={() => void install()}
        opened={installing !== null}
        title={`安装扩展 ${installing ?? ''}？`}
      />
    </div>
  );
};

export default MaintenanceTab;
