/**
 * 数据视图：筛选 + 分页 + 排序，全部走服务端，翻页不把整表拉到前端。
 */

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Button, Group, Loader, Select, Text } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import { useTableSort } from '@/hooks/useTableSort';
import type { SortState } from '@/hooks/useTableSort';
import { onPageRefresh } from '@/utils/page-refresh';

import FilterBar from '../FilterBar';
import RowsTable from '../RowsTable';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../constants';
import { useDbRows } from '../hooks/useDbRows';
import type { DbRowFilter, DbTarget } from '../types';
import { describeTotal } from '../utils';

import styles from './index.scss';

/** 用户还没点过列标题：不显式排序，服务端按主键 / ctid 给稳定的翻页顺序 */
const NO_SORT: SortState<string> = { key: '', direction: 'asc' };

/** 没配默认排序列：第一次点某列按升序走，再点切换 */
const SORT_DEFAULTS: Record<string, 'asc'> = {};

type DataTabProps = {
  /** 当前选中的对象；为空时只给提示 */
  target: DbTarget | null;
};

const DataTab = ({ target }: DataTabProps) => {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filter, setFilter] = useState<DbRowFilter | null>(null);

  const { sort, sortBy } = useTableSort<string>(NO_SORT, SORT_DEFAULTS);
  const { data, error, loading, reload } = useDbRows(target, {
    filter,
    page,
    pageSize,
    sortColumn: sort.key,
    sortDirection: sort.direction,
  });

  useEffect(() => onPageRefresh(reload), [reload]);

  if (!target) {
    return (
      <FreeEmpty description="选中后这里显示它的数据" message="从左侧选一张表" />
    );
  }

  const handleSort = (key: string) => {
    sortBy(key);
    setPage(0);
  };

  const retry = () => {
    void reload().catch(() => {
      // 失败已经落进 error，重试不再额外提示
    });
  };

  let tableContent: ReactNode = null;

  if (data) {
    tableContent = (
      <RowsTable
        columns={data.columns}
        emptyMessage="这一页没有数据"
        onSort={handleSort}
        rows={data.rows}
        sort={sort}
      />
    );
  } else if (loading) {
    tableContent = (
      <div className={styles.center}>
        <Loader size="sm" />
      </div>
    );
  }

  let footerText = '—';

  if (data) {
    const timing = loading ? '读取中' : `${data.durationMs} ms`;

    footerText = `${describeTotal(data.total, data.totalExact)} · 第 ${data.page + 1} 页 · ${timing}`;
  }

  return (
    <div className={styles.tab}>
      <Group className={styles.toolbar} justify="space-between" wrap="nowrap">
        <FilterBar
          columns={data?.columns ?? []}
          filter={filter}
          onApply={(next) => {
            setFilter(next);
            setPage(0);
          }}
        />
        <FreeIconAction label="刷新这一页" onClick={retry}>
          <IconRefresh size={16} stroke={1.9} />
        </FreeIconAction>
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
      <div className={styles.tableWrap}>{tableContent}</div>
      <div className={styles.footer}>
        <Text c="dimmed" size="xs">
          {footerText}
        </Text>
        <Group gap={8} wrap="nowrap">
          <Select
            allowDeselect={false}
            aria-label="每页条数"
            data={PAGE_SIZE_OPTIONS.map((option) => String(option))}
            onChange={(next) => {
              if (next) {
                setPageSize(Number(next));
                setPage(0);
              }
            }}
            size="xs"
            value={String(pageSize)}
            w={84}
          />
          <Button
            disabled={page === 0}
            onClick={() => setPage((current) => current - 1)}
            size="xs"
            variant="default"
          >
            上一页
          </Button>
          <Button
            disabled={!data?.hasNext}
            onClick={() => setPage((current) => current + 1)}
            size="xs"
            variant="default"
          >
            下一页
          </Button>
        </Group>
      </div>
    </div>
  );
};

export default DataTab;
