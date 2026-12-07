import { memo } from 'react';
import { Badge, UnstyledButton } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import { formatDate } from '@/utils/format';

import { EMPTY_CELL } from '../constants';
import { categoryLabel } from '../utils/notes';

import type { NotesTableProps } from './types';

import styles from './index.scss';

/** 日期缺失时显示占位；有日期就按全站格式 */
const formatDateOrEmpty = (value: string): string =>
  value === '' ? EMPTY_CELL : formatDate(value);

/**
 * 表格平铺：一行一篇笔记，分类只是「分类」单元格的内容。
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只管列宽与内容。
 */
const NotesTable = memo(
  ({
    rows,
    categoryLabels,
    countText,
    onOpen,
    loading,
    filtered,
    viewportRef,
  }: NotesTableProps) => {
    /** 首次读取还没有行，先不报 0，避免「笔记 (0)」这种误导 */
    const showCount = !(loading && rows.length === 0);

    return (
      <FreeTable tabularNums viewportRef={viewportRef}>
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th scope="col">
              笔记
              {showCount ? (
                <span className={styles.count}>({countText})</span>
              ) : null}
            </FreeTable.Th>
            <FreeTable.Th className={styles.categoryWidth} scope="col">
              分类
            </FreeTable.Th>
            <FreeTable.Th className={styles.statusWidth} scope="col">
              状态
            </FreeTable.Th>
            <FreeTable.Th className={styles.timeWidth} scope="col">
              来源
            </FreeTable.Th>
            <FreeTable.Th className={styles.timeWidth} scope="col">
              更新
            </FreeTable.Th>
          </FreeTable.Tr>
        </FreeTable.Thead>
        <FreeTable.Tbody>
          {rows.length > 0 ? (
            rows.map((record) => (
              <FreeTable.Tr
                className={styles.row}
                data-content-anchor={record.id}
                key={record.id}
                onClick={() => onOpen(record)}
              >
                <FreeTable.Td>
                  <UnstyledButton
                    aria-label={`预览 ${record.title}`}
                    className={styles.name}
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(record);
                    }}
                    type="button"
                  >
                    {record.title}
                  </UnstyledButton>
                  <div className={styles.summary}>{record.summary}</div>
                </FreeTable.Td>
                <FreeTable.Td className={styles.categoryWidth}>
                  <Badge size="xs" variant="light">
                    {categoryLabel(categoryLabels, record.category)}
                  </Badge>
                  {record.project !== null && record.project !== '' ? (
                    <div className={styles.project}>· {record.project}</div>
                  ) : null}
                </FreeTable.Td>
                <FreeTable.Td className={styles.status}>
                  {record.status === 'mastered' ? (
                    <Badge color="teal" size="xs" variant="light">
                      已掌握
                    </Badge>
                  ) : (
                    <Badge color="gray" size="xs" variant="light">
                      {record.status === 'learning' ? '在学' : record.status || EMPTY_CELL}
                    </Badge>
                  )}
                </FreeTable.Td>
                <FreeTable.Td className={styles.time}>
                  {record.publishedAt || EMPTY_CELL}
                </FreeTable.Td>
                <FreeTable.Td className={styles.time}>
                  {formatDateOrEmpty(record.updatedAt)}
                </FreeTable.Td>
              </FreeTable.Tr>
            ))
          ) : (
            <FreeTable.Tr>
              <FreeTable.Td colSpan={5}>
                <FreeEmpty
                  description={
                    filtered
                      ? undefined
                      : '在 learn-tech 里跑一次 note.py add 就会出现在这里'
                  }
                  icon={filtered ? 'searchOff' : 'inbox'}
                  message={
                    filtered
                      ? '没有符合当前筛选条件的笔记'
                      : '还没有技术笔记'
                  }
                />
              </FreeTable.Td>
            </FreeTable.Tr>
          )}
        </FreeTable.Tbody>
      </FreeTable>
    );
  },
);

export default NotesTable;
