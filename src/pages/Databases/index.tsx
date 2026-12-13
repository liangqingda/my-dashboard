/**
 * 数据库页：左边是「库 → schema → 表 / 视图」的目录，右边是对选中对象的四个视图。
 *
 * 只接本机 PostgreSQL（`/api/db/*` 由 Vite 中间件提供），默认只读：
 * 数据分页 / 结构 / 只读 SQL 台 / 会话清单，写操作与 DDL 不在这一期。
 * 实例概览（版本、连接数、库体积、运行时长）挂在标题行右侧的 stats 上。
 */

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Button, Loader, SegmentedControl, Text } from '@mantine/core';

import MenuContentLayout from '@/layouts/MenuContentLayout';
import type { MenuContentStat } from '@/layouts/MenuContentLayout';
import { isLocalCapable } from '@/utils/app-mode';
import { formatBytes } from '@/utils/format';
import { onPageRefresh } from '@/utils/page-refresh';

import CatalogPanel from './CatalogPanel';
import DataTab from './DataTab';
import SessionsTab from './SessionsTab';
import SqlTab from './SqlTab';
import StructureTab from './StructureTab';
import { DB_TABS } from './constants';
import { useDbOverview } from './hooks/useDbOverview';
import type { DbTab, DbTarget } from './types';
import { formatUptime, targetKeyOf } from './utils';

import styles from './index.scss';

/** 连接占用超过这一档就把指标标红：再往上连就要被拒了 */
const CONNECTION_WARN = 0.85;

const Databases = () => {
  const localCapable = isLocalCapable();
  const { error, loading, overview, reload } = useDbOverview();
  /** 用户点过的库；为空或已被删掉时回落到清单第一个 */
  const [preferredDatabase, setPreferredDatabase] = useState<string | null>(null);
  const [selection, setSelection] = useState<DbTarget | null>(null);
  const [tab, setTab] = useState<DbTab>('data');

  const database = useMemo(() => {
    if (!overview) {
      return null;
    }

    const kept = overview.databases.some(
      (item) => item.name === preferredDatabase,
    );

    return kept ? preferredDatabase : (overview.databases[0]?.name ?? null);
  }, [overview, preferredDatabase]);

  /** 换库后上一个库选中的对象不再有效：渲染时判掉，不必再用一个 effect 去清状态 */
  const activeTarget =
    selection && selection.database === database ? selection : null;

  // 顶栏刷新把实例概览一起重读：库清单与连接数都可能变
  useEffect(() => onPageRefresh(reload), [reload]);

  const stats = useMemo<MenuContentStat[]>(() => {
    if (!overview) {
      return [];
    }

    const used = overview.connections / Math.max(overview.maxConnections, 1);
    const totalBytes = overview.databases.reduce(
      (sum, item) => sum + item.sizeBytes,
      0,
    );

    return [
      { label: '版本', value: overview.serverVersion },
      {
        hint: '当前客户端连接数 / max_connections；接近上限时新连接会被拒绝',
        label: '连接',
        tone: used >= CONNECTION_WARN ? 'danger' : 'normal',
        value: `${overview.connections} / ${overview.maxConnections}`,
      },
      {
        label: '库',
        value: `${overview.databases.length} 个 · ${formatBytes(totalBytes)}`,
      },
      { label: '运行', value: formatUptime(overview.uptimeSeconds) },
    ];
  }, [overview]);

  const retry = () => {
    void reload().catch(() => {
      // 失败已经落进 error
    });
  };

  if (!localCapable) {
    return (
      <MenuContentLayout fill title="数据库">
        <Alert color="yellow" title="只在本地可用" variant="light">
          <Text size="sm">
            这一页直接读本机 PostgreSQL；当前宿主没有挂本机接口，只能看这一行说明。
          </Text>
        </Alert>
      </MenuContentLayout>
    );
  }

  let content: ReactNode;

  if (!overview && loading) {
    content = (
      <div className={styles.center}>
        <Loader size="sm" />
      </div>
    );
  } else if (!overview) {
    content = (
      <Alert color="red" title="连不上 PostgreSQL" variant="light">
        <Text size="sm">
          {`${error ?? '未知错误'}：确认本机 postgres 正在跑（brew services list），再点重试。`}
        </Text>
        <Button mt={8} onClick={retry} size="xs" variant="white">
          重试
        </Button>
      </Alert>
    );
  } else {
    content = (
      <div className={styles.shell}>
        <aside className={styles.catalog}>
          <CatalogPanel
            active={activeTarget}
            database={database}
            databases={overview.databases}
            onDatabaseChange={(next) => {
              setPreferredDatabase(next);
              setSelection(null);
            }}
            onSelect={(target) => {
              setSelection(target);
              setTab('data');
            }}
          />
        </aside>
        <section className={styles.content}>
          {error ? (
            <Alert color="red" title="刷新失败" variant="light">
              <Text size="sm">{error}</Text>
            </Alert>
          ) : null}
          <div className={styles.head}>
            <Text className={styles.target} size="sm">
              {activeTarget
                ? `${activeTarget.schema}.${activeTarget.name}`
                : '未选择对象'}
            </Text>
            <SegmentedControl
              data={DB_TABS.map((item) => ({
                label: item.label,
                value: item.value,
              }))}
              onChange={(next) => setTab(next)}
              size="xs"
              value={tab}
            />
          </div>
          <div className={styles.body}>
            {tab === 'data' ? (
              <DataTab
                key={activeTarget ? targetKeyOf(activeTarget) : 'none'}
                target={activeTarget}
              />
            ) : null}
            {tab === 'structure' ? <StructureTab target={activeTarget} /> : null}
            {tab === 'sql' && database !== null ? (
              <SqlTab database={database} />
            ) : null}
            {tab === 'sessions' ? <SessionsTab /> : null}
          </div>
        </section>
      </div>
    );
  }

  return (
    <MenuContentLayout fill stats={stats} title="数据库">
      {content}
    </MenuContentLayout>
  );
};

export default Databases;
