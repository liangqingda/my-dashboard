/**
 * 数据视图：筛选 + 分页 + 排序全部走服务端；编辑档下每行多出「改 / 删」，并能新增一行。
 *
 * 行定位只认服务端给的行标识（`rowIds`）：仅有主键的表可改删；
 * 页面不拼 `WHERE`，也不允许「没有定位条件」的删除。
 */

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Button,
  Group,
  Loader,
  Select,
  Text,
} from '@mantine/core';
import {
  IconPencil,
  IconPlus,
  IconRefresh,
  IconTrash,
} from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import ConfirmModal from '@/components/modals/ConfirmModal';
import { useMounted } from '@/hooks/useMounted';
import { useTableSort } from '@/hooks/useTableSort';
import type { SortState } from '@/hooks/useTableSort';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

import FilterBar from '../FilterBar';
import RowEditor from '../RowEditor';
import RowsTable from '../RowsTable';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../constants';
import { useDbMutation } from '../hooks/useDbMutation';
import { useDbRows } from '../hooks/useDbRows';
import type { DbCell, DbMode, DbResultColumn, DbRowFilter, DbTarget } from '../types';
import { cellText, describeTotal } from '../utils';
import { deleteDbRow, fetchEditRow } from '../utils/api';

import styles from './index.scss';

/** 用户还没点过列标题：不显式排序，服务端按主键 / ctid 给稳定的翻页顺序 */
const NO_SORT: SortState<string> = { key: '', direction: 'asc' };

/** 没配默认排序列：第一次点某列按升序走，再点切换 */
const SORT_DEFAULTS: Record<string, 'asc'> = {};

type DataTabProps = {
  /** 当前选中的对象；为空时只给提示 */
  target: DbTarget | null;
  /** 当前档位：浏览档不给改 */
  mode: DbMode;
};

const DataTab = ({ mode, target }: DataTabProps) => {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filter, setFilter] = useState<DbRowFilter | null>(null);
  /** 编辑中的行：`null` 关着，`{ row: null }` 是新增 */
  const [editor, setEditor] = useState<{ columns: DbResultColumn[]; row: { cells: DbCell[]; rowId: string } | null } | null>(
    null,
  );
  const [reading, setReading] = useState<string | null>(null);
  /** 待删除的行下标 */
  const [deleting, setDeleting] = useState<number | null>(null);

  const { sort, sortBy } = useTableSort<string>(NO_SORT, SORT_DEFAULTS);
  const { data, error, loading, reload } = useDbRows(target, {
    filter,
    page,
    pageSize,
    sortColumn: sort.key,
    sortDirection: sort.direction,
  });
  const { clearError, error: deleteError, run, saving } = useDbMutation();
  const mounted = useMounted();

  useEffect(() => onPageRefresh(reload), [reload]);

  if (!target) {
    return (
      <FreeEmpty description="选中后这里显示它的数据" message="从左侧选一张表" />
    );
  }

  const writable = mode !== 'browse' && data?.editable === true;

  const handleSort = (key: string) => {
    sortBy(key);
    setPage(0);
  };

  const retry = () => {
    void reload().catch(() => {
      // 失败已经落进 error，重试不再额外提示
    });
  };

  const openEditor = async (rowId: string, columns: DbResultColumn[]) => {
    setReading(rowId);

    try {
      const { values } = await fetchEditRow({ mode, rowId, target });
      const cells = columns.map(({ name }) => {
        if (!Object.hasOwn(values, name)) {
          throw new Error('表结构已变化，请刷新后重试');
        }

        return values[name] ?? null;
      });

      if (mounted.current) {
        setEditor({ columns, row: { cells, rowId } });
      }
    } catch (caught) {
      if (mounted.current) {
        notify({ color: 'red', message: getErrorMessage(caught, '读取原值失败') });
      }
    } finally {
      if (mounted.current) {
        setReading(null);
      }
    }
  };

  const deletingCells =
    deleting === null ? null : (data?.rows[deleting] ?? null);

  const confirmDelete = async () => {
    const rowId = deleting === null ? null : (data?.rowIds[deleting] ?? null);

    if (!rowId) {
      return;
    }

    const result = await run(
      () => deleteDbRow({ mode, rowId, target }),
      '删除失败',
    );

    if (result && mounted.current) {
      setDeleting(null);
      await reload();
    }
  };

  let tableContent: ReactNode = null;

  if (data) {
    tableContent = (
      <RowsTable
        actions={
          writable && data.keys.length > 0
            ? (rowIndex) => (
                <>
                  <FreeIconAction
                    disabled={reading !== null}
                    label="改这一行"
                    loading={reading === data.rowIds[rowIndex]}
                    onClick={() => {
                      const rowId = data.rowIds[rowIndex];

                      if (rowId) {
                        void openEditor(rowId, data.columns);
                      }
                    }}
                    size="xs"
                  >
                    <IconPencil size={14} stroke={1.9} />
                  </FreeIconAction>
                  <FreeIconAction
                    disabled={reading !== null}
                    label="删这一行"
                    onClick={() => {
                      clearError();
                      setDeleting(rowIndex);
                    }}
                    size="xs"
                    tone="danger"
                  >
                    <IconTrash size={14} stroke={1.9} />
                  </FreeIconAction>
                </>
              )
            : undefined
        }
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
        <Group gap={6} wrap="nowrap">
          {writable ? (
            <Button
              disabled={reading !== null}
              leftSection={<IconPlus size={14} stroke={2} />}
              onClick={() => setEditor({ columns: data.columns, row: null })}
              size="xs"
              variant="default"
            >
              新增行
            </Button>
          ) : null}
          <FreeIconAction label="刷新这一页" onClick={retry}>
            <IconRefresh size={16} stroke={1.9} />
          </FreeIconAction>
        </Group>
      </Group>
      {writable && data.keys.length === 0 ? (
        <Text c="dimmed" size="xs">此表没有主键，仅支持新增行。</Text>
      ) : null}
      {!writable && data && data.editable ? (
        <Text c="dimmed" size="xs">
          当前是浏览档：切到「编辑」才能改数据
        </Text>
      ) : null}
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
      {editor ? (
        <RowEditor
          columns={editor.columns}
          mode={mode}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            void reload().catch(() => {
              // 读失败会落进 error
            });
          }}
          opened
          row={editor.row}
          target={target}
        />
      ) : null}
      <ConfirmModal
        confirmLabel="删除"
        danger
        description={
          deletingCells ? (
            <div className={styles.confirmBody}>
              <Text size="sm">
                {`从 ${target.schema}.${target.name} 删除这一行，删除后无法撤销。`}
              </Text>
              <Text c="dimmed" size="xs">
                {data?.columns
                  .slice(0, 4)
                  .map((column, index) => {
                    const cell = deletingCells[index];

                    return `${column.name} = ${cell === null ? 'NULL' : cellText(cell)}`;
                  })
                  .join(' · ')}
              </Text>
              {deleteError ? (
                <Alert color="red" title="没有删除" variant="light">
                  <Text className={styles.errorText} size="sm">
                    {deleteError}
                  </Text>
                </Alert>
              ) : null}
            </div>
          ) : (
            '这一行已经不在了，刷新后重试。'
          )
        }
        loading={saving}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
        opened={deleting !== null}
        title="删除这一行？"
      />
    </div>
  );
};

export default DataTab;
