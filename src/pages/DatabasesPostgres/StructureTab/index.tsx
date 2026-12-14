/**
 * 结构视图：表的档位 / 体积 / 行数 + 列清单 + 索引清单，管理档下带表级运维动作。
 *
 * 动作都是在 SQL 台里也做得到的事，放这里只是为了少打一遍表名：
 * 复制建表语句、VACUUM ANALYZE、ANALYZE、REINDEX、TRUNCATE、DROP TABLE。
 * 改数据的两项（TRUNCATE / DROP）要手打表名，服务端还会再校验一次确认短语。
 *
 * 普通视图没有物理存储、行统计与索引，头部只给类型徽章，也不摆索引区；
 * 物化视图有实体，照常显示。分区父表的体积与行数由叶子分区汇总（服务端算好，
 * 这里标一句「含分区」，避免被读成父表自身的占用量）。
 */

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Menu,
  ScrollArea,
  Text,
} from '@mantine/core';
import {
  IconChevronDown,
  IconCopy,
  IconDatabaseOff,
  IconEraser,
  IconRefresh,
} from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import { useMounted } from '@/hooks/useMounted';
import { copyText } from '@/utils/clipboard';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

import ColumnsTable from '../ColumnsTable';
import ConfirmExecuteModal from '../ConfirmExecuteModal';
import { useDbTable } from '../hooks/useDbTable';
import IndexesTable from '../IndexesTable';
import type { DbMode, DbTable, DbTarget } from '../types';
import { identifierOf, hasOwnStorage, OBJECT_KIND_LABELS } from '../utils';
import { runDbExecute } from '../utils/api';

import styles from './index.scss';

type StructureTabProps = {
  /** 当前对象；为空时只给提示 */
  target: DbTarget | null;
  /** 当前档位：管理档才给表级动作 */
  mode: DbMode;
  /** 打开 SQL 台并带入一段语句 */
  onOpenSql: (sql: string) => void;
};

/** 一次待确认的表级动作 */
type TableAction = {
  /** 标题 */
  title: string;
  /** 说明 */
  description: string;
  /** 语句 */
  sql: string;
  /** 要手打的短语；空串表示不需要 */
  phrase: string;
};

/**
 * 建表语句：列定义从结构页已有的信息拼，够贴进 SQL 台改。
 *
 * 索引、约束、注释不在里面（结构页没读到那一层），只作一个起点。
 */
const createTableSql = (table: DbTable): string => {
  const columns = table.columns.map((column) =>
    [
      `  ${identifierOf(column.name)} ${column.type}`,
      column.default === null ? '' : `default ${column.default}`,
      column.nullable ? '' : 'not null',
    ]
      .filter(Boolean)
      .join(' '),
  );

  return `create table ${identifierOf(table.schema)}.${identifierOf(table.name)} (\n${columns.join(',\n')}\n);`;
};

const StructureTab = ({ mode, onOpenSql, target }: StructureTabProps) => {
  const { error, loading, reload, table } = useDbTable(target);
  const mounted = useMounted();
  const [pending, setPending] = useState<TableAction | null>(null);
  const [running, setRunning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => onPageRefresh(reload), [reload]);

  if (!target) {
    return (
      <FreeEmpty description="选中后这里显示列与索引" message="从左侧选一张表" />
    );
  }

  const retry = () => {
    void reload().catch(() => {
      // 失败已经落进 error
    });
  };

  const qualified = `${identifierOf(target.schema)}.${identifierOf(target.name)}`;
  const canAdmin = mode === 'admin';

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);

    notify({
      color: ok ? 'teal' : 'red',
      message: ok ? `已复制${label}` : '复制失败：浏览器没给剪贴板权限',
    });
  };

  const request = (action: TableAction) => {
    setActionError(null);
    setPending(action);
  };

  const runPending = async () => {
    if (!pending) {
      return;
    }

    setRunning(true);
    setActionError(null);

    try {
      await runDbExecute(target.database, pending.sql, 'admin', {
        confirm: pending.phrase,
      });

      if (!mounted.current) {
        return;
      }

      notify({ color: 'teal', message: `${pending.title} 已执行` });
      setPending(null);
      await reload();
    } catch (caught) {
      if (mounted.current) {
        setActionError(caught instanceof Error ? caught.message : '执行失败');
      }
    } finally {
      if (mounted.current) {
        setRunning(false);
      }
    }
  };

  let content: ReactNode;

  if (table) {
    content = (
      <ScrollArea className={styles.scroll} offsetScrollbars type="hover">
        <div className={styles.body}>
          {table.comment ? (
            <Text c="dimmed" size="sm">
              {table.comment}
            </Text>
          ) : null}
          <ColumnsTable table={table} />
          {hasOwnStorage(table.kind) ? (
            <IndexesTable onCopy={(sql, label) => void copy(sql, label)} table={table} />
          ) : null}
        </div>
      </ScrollArea>
    );
  } else if (loading) {
    content = (
      <div className={styles.center}>
        <Loader size="sm" />
      </div>
    );
  } else {
    content = <FreeEmpty message="还没有读到结构" />;
  }

  return (
    <div className={styles.tab}>
      <Group className={styles.header} justify="space-between" wrap="nowrap">
        <Group gap={8} wrap="nowrap">
          {table ? (
            <>
              <Badge size="sm" variant="light">
                {OBJECT_KIND_LABELS[table.kind]}
              </Badge>
              {hasOwnStorage(table.kind) ? (
                <Text c="dimmed" size="xs">
                  {`${table.totalPretty}${table.kind === 'partitioned' ? '（含分区）' : ''} · 活行 ${table.liveTuples} · 死行 ${table.deadTuples}`}
                </Text>
              ) : null}
            </>
          ) : null}
        </Group>
        <Group gap={4} wrap="nowrap">
          {table ? (
            <Menu position="bottom-end" width={210}>
              <Menu.Target>
                <Button
                  rightSection={<IconChevronDown size={13} stroke={2} />}
                  size="compact-xs"
                  variant="default"
                >
                  表操作
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>只读</Menu.Label>
                <Menu.Item
                  leftSection={<IconCopy size={14} stroke={1.9} />}
                  onClick={() => void copy(createTableSql(table), ' 建表语句')}
                >
                  复制建表语句
                </Menu.Item>
                <Menu.Item onClick={() => onOpenSql(`select * from ${qualified} limit 50;`)}>
                  在 SQL 台查询
                </Menu.Item>
                <Menu.Divider />
                <Menu.Label>{canAdmin ? '运维' : '运维（需要管理档）'}</Menu.Label>
                <Menu.Item
                  disabled={!canAdmin}
                  onClick={() =>
                    request({
                      description: `回收 ${qualified} 的死行并更新统计信息，不阻塞写入。`,
                      phrase: '',
                      sql: `vacuum (analyze) ${qualified}`,
                      title: 'VACUUM ANALYZE',
                    })
                  }
                >
                  VACUUM ANALYZE
                </Menu.Item>
                <Menu.Item
                  disabled={!canAdmin}
                  onClick={() =>
                    request({
                      description: `只更新 ${qualified} 的统计信息，给规划器用。`,
                      phrase: '',
                      sql: `analyze ${qualified}`,
                      title: 'ANALYZE',
                    })
                  }
                >
                  ANALYZE
                </Menu.Item>
                <Menu.Item
                  disabled={!canAdmin}
                  onClick={() =>
                    request({
                      description: `重建 ${qualified} 的全部索引，期间会阻塞写入。`,
                      phrase: '',
                      sql: `reindex table ${qualified}`,
                      title: 'REINDEX',
                    })
                  }
                >
                  REINDEX
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item
                  color="red"
                  disabled={!canAdmin}
                  leftSection={<IconEraser size={14} stroke={1.9} />}
                  onClick={() =>
                    request({
                      description: `清空 ${qualified} 的全部行，表结构保留；TRUNCATE 不可回滚。`,
                      phrase: target.name,
                      sql: `truncate table ${qualified}`,
                      title: 'TRUNCATE',
                    })
                  }
                >
                  TRUNCATE
                </Menu.Item>
                <Menu.Item
                  color="red"
                  disabled={!canAdmin}
                  leftSection={<IconDatabaseOff size={14} stroke={1.9} />}
                  onClick={() =>
                    request({
                      description: `删除 ${qualified} 与它的全部数据、索引，无法撤销；执行前会先做一次 pg_dump 快照。`,
                      phrase: target.name,
                      sql: `drop table ${qualified}`,
                      title: 'DROP TABLE',
                    })
                  }
                >
                  DROP TABLE
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ) : null}
          <FreeIconAction label="重新读取结构" onClick={retry}>
            <IconRefresh size={16} stroke={1.9} />
          </FreeIconAction>
        </Group>
      </Group>
      {error ? (
        <Alert color="red" title="读取失败" variant="light">
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm">{error}</Text>
            <Button onClick={retry} size="xs" variant="white">
              重试
            </Button>
          </Group>
        </Alert>
      ) : null}
      {content}
      <ConfirmExecuteModal
        confirmLabel="执行"
        description={pending?.description ?? ''}
        error={actionError}
        loading={running}
        onCancel={() => setPending(null)}
        onConfirm={() => void runPending()}
        opened={pending !== null}
        phrase={pending?.phrase ?? ''}
        title={pending?.title ?? ''}
      />
    </div>
  );
};

export default StructureTab;
