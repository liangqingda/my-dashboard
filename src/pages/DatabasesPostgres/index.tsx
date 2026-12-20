/**
 * PG 页（数据库分组下的 PostgreSQL 子页）：左边是「库 → schema → 表 / 视图」的目录，
 * 右边是对选中对象的四个视图。
 *
 * 只接本机 PostgreSQL（`/api/db/*` 由 Vite 中间件提供）；查询、改数据、改结构、运维都在这一页，
 * 能做什么由右上角的档位决定（浏览 / 编辑 / 管理），档位只管界面放不放行，服务端还会再拦一次。
 * 实例概览（版本、连接数、库体积、运行时长）挂在标题行右侧的 stats 上。
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  Menu,
  SegmentedControl,
  Text,
} from '@mantine/core';
import { IconCheck, IconChevronDown, IconPlayerPlay } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import ContentLoader from '@/components/feedback/ContentLoader';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import type { MenuContentStat } from '@/layouts/MenuContentLayout';
import { isLocalCapable } from '@/utils/app-mode';
import { formatBytes } from '@/utils/format';
import { onPageRefresh } from '@/utils/page-refresh';

import CatalogPanel from './CatalogPanel';
import DataTab from './DataTab';
import SessionsTab from './SessionsTab';
import MaintenanceTab from './MaintenanceTab';
import SqlTab from './SqlTab';
import StructureTab from './StructureTab';
import { DB_MODES, DB_TABS } from './constants';
import { useDbOverview } from './hooks/useDbOverview';
import { useDbTable } from './hooks/useDbTable';
import type { DbMode, DbTab, DbTarget } from './types';
import { formatUptime, hasOwnStorage, OBJECT_KIND_LABELS, targetKeyOf } from './utils';

import styles from './index.scss';

/** 连接占用超过这一档就把指标标红：再往上连就要被拒了 */
const CONNECTION_WARN = 0.85;

const DatabasesPostgres = () => {
  const localCapable = isLocalCapable();
  const { error, loading, overview, reload } = useDbOverview();
  /** 用户点过的库；为空或已被删掉时回落到清单第一个 */
  const [preferredDatabase, setPreferredDatabase] = useState<string | null>(null);
  const [selection, setSelection] = useState<DbTarget | null>(null);
  const [tab, setTab] = useState<DbTab>('data');
  /** 档位不落盘：每次进页面都从浏览档开始，写完想改别的再自己切 */
  const [mode, setMode] = useState<DbMode>('browse');
  /** SQL 台把执行入口注册到这一层：head 行的图标按钮调用它，进行中状态回传给按钮 */
  const [sqlRun, setSqlRun] = useState<(() => void) | null>(null);
  const [sql, setSql] = useState('');
  const [sqlBusy, setSqlBusy] = useState(false);
  const handleSqlBusy = useCallback((busy: boolean) => setSqlBusy(busy), []);
  // React 会把函数参数当作状态更新器，包一层才能保存执行入口本身。
  const handleSqlRun = useCallback((run: (() => void) | null) => setSqlRun(() => run), []);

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

  /*
   * 表结构（列 / 索引 / 活行死行）只服务结构视图：标题右边摆类型徽章与行统计，
   * 切到别的视图就不取数
   */
  const {
    error: tableError,
    loading: tableLoading,
    reload: reloadTable,
    table,
  } = useDbTable(activeTarget, tab === 'structure');

  // 顶栏刷新把实例概览一起重读：库清单与连接数都可能变
  useEffect(() => onPageRefresh(reload), [reload]);
  useEffect(() => onPageRefresh(reloadTable), [reloadTable]);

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
        hint: '整库物理体积（含 pg_catalog 系统目录）；下拉框显示的是业务对象合计，不含系统 schema',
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
      <MenuContentLayout fill title="PG">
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
    content = <ContentLoader label="正在读取数据库实例" />;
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
            <Group gap={8} wrap="nowrap">
              <Text className={styles.target} size="sm">
                {activeTarget
                  ? `${activeTarget.schema}.${activeTarget.name}`
                  : '未选择对象'}
              </Text>
              {activeTarget ? (
                <Badge size="sm" variant="default">
                  {OBJECT_KIND_LABELS[activeTarget.kind]}
                </Badge>
              ) : null}
              {table && hasOwnStorage(table.kind) ? (
                <Text c="dimmed" size="xs">
                  {`活行 ${table.liveTuples} · 死行 ${table.deadTuples}`}
                </Text>
              ) : null}
              {tab === 'sql' && database !== null ? (
                <FreeIconAction
                  ariaBusy={sqlBusy}
                  disabled={!sql.trim() || sqlBusy}
                  label="执行 SQL"
                  loading={sqlBusy}
                  onClick={() => sqlRun?.()}
                  size="xs"
                  tooltipLabel="执行 SQL（⌘/Ctrl + Enter）"
                >
                  <IconPlayerPlay size={14} stroke={1.9} />
                </FreeIconAction>
              ) : null}
            </Group>
            <Group gap={8} wrap="nowrap">
              <SegmentedControl
                data={DB_TABS.map((item) => ({
                  label: item.label,
                  value: item.value,
                }))}
                onChange={(next) => setTab(next)}
                size="xs"
                value={tab}
              />
              <Menu position="bottom-end" width={140}>
                <Menu.Target>
                  <Button
                    aria-label="执行档位"
                    rightSection={<IconChevronDown size={13} stroke={2} />}
                    size="compact-xs"
                    variant="default"
                  >
                    {DB_MODES.find((item) => item.value === mode)?.label ?? mode}
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  {DB_MODES.map((item) => (
                    <Menu.Item
                      key={item.value}
                      leftSection={
                        item.value === mode ? (
                          <IconCheck size={14} stroke={1.9} />
                        ) : undefined
                      }
                      onClick={() => setMode(item.value)}
                    >
                      {item.label}
                    </Menu.Item>
                  ))}
                </Menu.Dropdown>
              </Menu>
            </Group>
          </div>
          <div className={styles.body}>
            {tab === 'data' ? (
              <DataTab
                key={activeTarget ? targetKeyOf(activeTarget) : 'none'}
                mode={mode}
                target={activeTarget}
              />
            ) : null}
            {tab === 'structure' ? (
              <StructureTab
                error={tableError}
                loading={tableLoading}
                reload={reloadTable}
                table={table}
                target={activeTarget}
              />
            ) : null}
            {tab === 'sql' && database !== null ? (
              <SqlTab
                database={database}
                mode={mode}
                onBusyChange={handleSqlBusy}
                onRegisterRun={handleSqlRun}
                onSqlChange={setSql}
                sql={sql}
              />
            ) : null}
            {tab === 'sessions' ? <SessionsTab mode={mode} /> : null}
            {tab === 'maintenance' && database !== null ? (
              <MaintenanceTab database={database} mode={mode} />
            ) : null}
          </div>
        </section>
      </div>
    );
  }

  return (
    <MenuContentLayout fill stats={stats} title="PG">
      {content}
    </MenuContentLayout>
  );
};

export default DatabasesPostgres;
