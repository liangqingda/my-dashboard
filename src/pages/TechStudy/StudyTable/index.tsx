import { memo } from 'react';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import SortableTh from '@/components/tables/SortableTh';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import type { StudyRecord } from '@/utils/study-notes';

import { EMPTY_CELL } from '../constants';
import type { StudyTableProps } from '../types';
import { updatedAtLabel } from '../utils/study';

import styles from './index.scss';

/**
 * 学习笔记表格：一行一篇，标题、分类、更新时间都是纯文字，点行打开预览。
 * 标题与更新时间两列可排序（默认更新时间新的在前，切换规则见 `useTableSort`）；
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只补列宽与内容。
 * 没有分类列的分组形态：学习笔记按领域分目录，但同一页里按时间看比按目录看更常用，
 * 分类只作为一个可筛选的短列。
 */
const StudyTable = memo(
  ({
    records,
    loading,
    filtered,
    sort,
    onSort,
    onOpen,
    viewportRef,
  }: StudyTableProps) => {
    const renderRow = (record: StudyRecord) => (
      <FreeTable.Tr
        data-content-anchor={record.path}
        key={record.path}
        onClick={() => onOpen(record)}
      >
        <FreeTable.Td className={styles.nameWidth}>
          <FreeTruncatedText
            className={styles.name}
            ellipsis="end"
            onClick={() => onOpen(record)}
            text={record.title}
          />
        </FreeTable.Td>
        <FreeTable.Td className={styles.categoryWidth}>
          <FreeTruncatedText
            className={styles.category}
            ellipsis="end"
            text={record.categoryLabel || record.category || EMPTY_CELL}
          />
        </FreeTable.Td>
        <FreeTable.Td className={styles.timeWidth}>
          {updatedAtLabel(record.updatedAt) || EMPTY_CELL}
        </FreeTable.Td>
      </FreeTable.Tr>
    );

    return (
      <FreeTable tabularNums viewportRef={viewportRef}>
        <FreeTable.Thead>
          <FreeTable.Tr>
            <SortableTh
              className={styles.nameWidth}
              label="标题"
              onSort={onSort}
              sort={sort}
              sortKey="title"
            />
            <FreeTable.Th className={styles.categoryWidth} scope="col">
              分类
            </FreeTable.Th>
            <SortableTh
              className={styles.timeWidth}
              label="更新时间"
              onSort={onSort}
              sort={sort}
              sortKey="updated"
            />
          </FreeTable.Tr>
        </FreeTable.Thead>
        {records.length === 0 ? (
          <FreeTable.Tbody>
            <FreeTable.Tr>
              <FreeTable.Td colSpan={3}>
                {loading ? (
                  <span className={styles.loading}>正在读取学习笔记…</span>
                ) : (
                  <FreeEmpty
                    description={
                      filtered
                        ? undefined
                        : '用 study-notes 写一篇（如 database:表）就会出现在这里'
                    }
                    icon={filtered ? 'searchOff' : 'inbox'}
                    message={
                      filtered
                        ? '没有符合当前筛选条件的笔记'
                        : '还没有学习笔记'
                    }
                  />
                )}
              </FreeTable.Td>
            </FreeTable.Tr>
          </FreeTable.Tbody>
        ) : (
          <FreeTable.Tbody>{records.map(renderRow)}</FreeTable.Tbody>
        )}
      </FreeTable>
    );
  },
);

export default StudyTable;
