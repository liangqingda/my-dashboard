import { memo } from 'react';
import { UnstyledButton } from '@mantine/core';

import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { EMPTY_CELL } from '../constants';
import { categoryLabel } from '../utils/records';

import type { RecordsTableProps } from './types';

import styles from './index.scss';

/**
 * 表格平铺：一行一条记录。分类、项目都是单元格里的纯文字；描述单独成列，
 * 单行尾部省略；表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，
 * 这里只管列宽与内容。
 */
const RecordsTable = memo(
  ({
    records,
    categoryLabels,
    onOpen,
    viewportRef,
  }: RecordsTableProps) => (
    <FreeTable tabularNums viewportRef={viewportRef}>
      <FreeTable.Thead>
        <FreeTable.Tr>
          <FreeTable.Th scope="col">
            知识点
            <span className={styles.headerCount}>({records.length})</span>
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
        {records.map((record) => (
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
        ))}
      </FreeTable.Tbody>
    </FreeTable>
  ),
);

export default RecordsTable;
