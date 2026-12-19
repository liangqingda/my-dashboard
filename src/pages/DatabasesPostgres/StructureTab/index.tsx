/**
 * 结构视图：列清单 + 索引清单。
 *
 * 对象类型徽章与活行 / 死行统计摆在页面标题行（页面层取数），体积左侧目录已有，
 * 这里不重复；本视图只摆列与索引。
 *
 * 普通视图没有物理存储、行统计与索引，不摆索引区；物化视图有实体，照常显示。
 */

import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Alert, Button, Group, ScrollArea, Text } from '@mantine/core';

import ContentLoader from '@/components/feedback/ContentLoader';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import { copyText } from '@/utils/clipboard';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

import ColumnsTable from '../ColumnsTable';
import IndexesTable from '../IndexesTable';
import type { DbTable, DbTarget } from '../types';
import { hasOwnStorage } from '../utils';

import styles from './index.scss';

type StructureTabProps = {
  /** 当前对象；为空时只给提示 */
  target: DbTarget | null;
  /** 表结构（列 / 索引 / 活行死行）；由页面层取好传进来 */
  table: DbTable | null;
  /** 表结构读取中 */
  loading: boolean;
  /** 表结构读取失败；空串表示没有失败 */
  error: string | null;
  /** 重读表结构 */
  reload: () => Promise<void>;
};

const StructureTab = ({ error, loading, reload, table, target }: StructureTabProps) => {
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

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);

    notify({
      color: ok ? 'teal' : 'red',
      message: ok ? `已复制${label}` : '复制失败：浏览器没给剪贴板权限',
    });
  };

  let content: ReactNode;

  if (table) {
    content = (
      <ScrollArea className={styles.scroll} offsetScrollbars type="hover">
        <div className={styles.body}>
          <ColumnsTable table={table} />
          {hasOwnStorage(table.kind) ? (
            <IndexesTable onCopy={(sql, label) => void copy(sql, label)} table={table} />
          ) : null}
        </div>
      </ScrollArea>
    );
  } else if (loading) {
    content = <ContentLoader label="正在读取表结构" />;
  } else {
    content = <FreeEmpty message="还没有读到结构" />;
  }

  return (
    <div className={styles.tab}>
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
    </div>
  );
};

export default StructureTab;
