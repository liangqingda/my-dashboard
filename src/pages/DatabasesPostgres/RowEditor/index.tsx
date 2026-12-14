/**
 * 行编辑弹窗：改一行 / 插一行，字段按列逐个给。
 *
 * 三态很清楚：勾了 NULL 就是 `null`；没勾且输入框有内容就是那个字符串；
 * 新增时输入框留空 = 这一列不传（走数据库默认值），改行时不会有这个第三态——
 * 改行送的是每一列的当前值，留空就是真的改成空串。
 *
 * 行定位只认父级传下来的 `rowId`，弹窗自己不拼 `WHERE`。
 */

import { useState } from 'react';
import { Alert, Button, Group, Text } from '@mantine/core';

import FreeChoice from '@/components/fields/FreeChoice';
import FreeInput from '@/components/fields/FreeInput';
import FreeModal from '@/components/modals/FreeModal';
import { useMounted } from '@/hooks/useMounted';
import { notify } from '@/utils/notify';

import { insertDbRow, updateDbRow } from '../utils/api';
import type { DbCell, DbMode, DbMutation, DbResultColumn, DbTarget } from '../types';

import styles from './index.scss';

/** 输入框占位：勾了 NULL 就写 NULL，主键另说一句 */
const placeholderOf = (column: DbResultColumn, isNull: boolean): string => {
  if (isNull) {
    return 'NULL';
  }

  return column.primary ? '主键（可改）' : '值';
};

type RowEditorProps = {
  /** 是否打开 */
  opened: boolean;
  /** 目标对象 */
  target: DbTarget;
  /** 列 */
  columns: DbResultColumn[];
  /** 档位（父级保证至少是编辑档） */
  mode: DbMode;
  /** 要改的行：`null` 表示新增 */
  row: { cells: DbCell[]; rowId: string } | null;
  /** 关闭 */
  onClose: () => void;
  /** 保存成功后回传结果，父级据此刷新 */
  onSaved: (mutation: DbMutation) => void;
};

/** 单元格 → 输入框初值（NULL 单独用勾选表达） */
const textOf = (cell: DbCell | undefined): string =>
  cell === null || cell === undefined ? '' : String(cell);

const RowEditor = ({
  columns,
  mode,
  onClose,
  onSaved,
  opened,
  row,
  target,
}: RowEditorProps) => {
  const mounted = useMounted();
  const [values, setValues] = useState<string[]>(() =>
    columns.map((_, index) => textOf(row?.cells[index])),
  );
  const [nulls, setNulls] = useState<boolean[]>(() =>
    columns.map((_, index) => row?.cells[index] === null),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editing = row !== null;

  const setValueAt = (index: number, next: string) => {
    setValues((current) => current.map((item, at) => (at === index ? next : item)));
  };

  const setNullAt = (index: number, next: boolean) => {
    setNulls((current) => current.map((item, at) => (at === index ? next : item)));
  };

  /** 组装提交值：改行送全部列，新增跳过留空列 */
  const collect = (): Record<string, DbCell> => {
    const payload: Record<string, DbCell> = {};

    columns.forEach((column, index) => {
      if (nulls[index]) {
        payload[column.name] = null;

        return;
      }

      const text = values[index] ?? '';

      if (editing || text !== '') {
        payload[column.name] = text;
      }
    });

    return payload;
  };

  const submit = async () => {
    setSaving(true);
    setError(null);

    try {
      const payload = row
        ? await updateDbRow({ mode, rowId: row.rowId, target, values: collect() })
        : await insertDbRow({ mode, target, values: collect() });

      if (!mounted.current) {
        return;
      }

      notify({
        color: 'teal',
        message: editing
          ? `已保存 ${target.schema}.${target.name}（${payload.mutation.affected} 行）`
          : `已插入 ${target.schema}.${target.name}`,
      });
      onSaved(payload.mutation);
    } catch (caught) {
      if (mounted.current) {
        setError(caught instanceof Error ? caught.message : '保存失败');
      }
    } finally {
      if (mounted.current) {
        setSaving(false);
      }
    }
  };

  return (
    <FreeModal
      frame="fixed"
      onClose={onClose}
      opened={opened}
      size={720}
      title={editing ? `改一行 · ${target.name}` : `新增一行 · ${target.name}`}
    >
      <div className={styles.body}>
        <Text c="dimmed" size="xs">
          {editing
            ? `${target.schema}.${target.name} · 改完一次性提交，任一列失败整行不落`
            : `${target.schema}.${target.name} · 留空的列不写，走数据库默认值`}
        </Text>
        <div className={styles.grid}>
          {columns.map((column, index) => (
            <div className={styles.field} key={column.name}>
              <Group gap={6} justify="space-between" wrap="nowrap">
                <Text className={styles.name} size="xs">
                  {column.name}
                </Text>
                <Text c="dimmed" size="xs">
                  {column.type}
                </Text>
              </Group>
              <FreeInput
                ariaLabel={`${column.name} 的值`}
                onChange={(next) => {
                  // 勾了 NULL 就不收输入：值由复选框决定，输入框只显示占位
                  if (nulls[index] !== true) {
                    setValueAt(index, next);
                  }
                }}
                placeholder={placeholderOf(column, nulls[index] === true)}
                value={nulls[index] ? '' : (values[index] ?? '')}
                width="100%"
              />
              <FreeChoice
                checked={nulls[index] === true}
                control="checkbox"
                label="NULL"
                onChange={(next) => setNullAt(index, next)}
              />
            </div>
          ))}
        </div>
        {error ? (
          <Alert color="red" title="没有保存" variant="light">
            <Text className={styles.errorText} size="sm">
              {error}
            </Text>
          </Alert>
        ) : null}
        <Group justify="flex-end" wrap="nowrap">
          <Button onClick={onClose} size="xs" variant="default">
            取消
          </Button>
          <Button loading={saving} onClick={() => void submit()} size="xs">
            {editing ? '保存' : '插入'}
          </Button>
        </Group>
      </div>
    </FreeModal>
  );
};

export default RowEditor;
