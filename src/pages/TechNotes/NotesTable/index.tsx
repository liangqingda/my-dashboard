import { memo } from 'react';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { EMPTY_CELL } from '../constants';
import { categoryLabel } from '../utils/notes';

import type { NotesTableProps } from './types';

import styles from './index.scss';

/**
 * 表格平铺：一行一篇笔记。分类、项目都是单元格里的纯文字；结论单独成列，
 * 单行尾部省略；表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，
 * 这里只管列宽与内容。发布时间与添加时间在详情的基础信息里，不占列。
 */
const NotesTable = memo(
  ({
    rows,
    categoryLabels,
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
                <span className={styles.count}>({rows.length})</span>
              ) : null}
            </FreeTable.Th>
            <FreeTable.Th className={styles.summaryWidth} scope="col">
              描述
            </FreeTable.Th>
            <FreeTable.Th className={styles.categoryWidth} scope="col">
              分类
            </FreeTable.Th>
            <FreeTable.Th className={styles.projectWidth} scope="col">
              项目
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
                  <FreeTruncatedText
                    className={styles.name}
                    ellipsis="end"
                    onClick={() => onOpen(record)}
                    text={record.title}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.summaryWidth}>
                  <FreeTruncatedText
                    className={styles.summary}
                    ellipsis="end"
                    text={record.summary || EMPTY_CELL}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.categoryWidth}>
                  <FreeTruncatedText
                    className={styles.category}
                    ellipsis="end"
                    text={categoryLabel(categoryLabels, record.category)}
                  />
                </FreeTable.Td>
                <FreeTable.Td className={styles.projectWidth}>
                  <FreeTruncatedText
                    className={styles.project}
                    ellipsis="end"
                    text={record.project || EMPTY_CELL}
                  />
                </FreeTable.Td>
              </FreeTable.Tr>
            ))
          ) : (
            <FreeTable.Tr>
              <FreeTable.Td colSpan={4}>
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
