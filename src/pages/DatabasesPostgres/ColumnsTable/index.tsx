/**
 * 结构页的列清单：列名 / 类型 / 可空 / 默认值 / 注释，主键单独一个徽章。
 */

import { Badge, Group, Text } from '@mantine/core';

import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { EMPTY_CELL } from '@/utils/empty-cell';

import type { DbTable } from '../types';

import styles from './index.scss';

type ColumnsTableProps = {
  /** 当前表的结构 */
  table: DbTable;
};

const ColumnsTable = ({ table }: ColumnsTableProps) => (
  <section className={styles.section}>
    <Text className={styles.sectionTitle} size="sm">
      {`列 · ${table.columns.length}`}
    </Text>
    <FreeTable embedded>
      <FreeTable.Thead>
        <FreeTable.Tr>
          <FreeTable.Th scope="col" style={{ width: '22%' }}>
            列名
          </FreeTable.Th>
          <FreeTable.Th scope="col" style={{ width: '18%' }}>
            类型
          </FreeTable.Th>
          <FreeTable.Th scope="col" style={{ width: '12%' }}>
            可空
          </FreeTable.Th>
          <FreeTable.Th scope="col" style={{ width: '22%' }}>
            默认值
          </FreeTable.Th>
          <FreeTable.Th scope="col">
            注释
          </FreeTable.Th>
        </FreeTable.Tr>
      </FreeTable.Thead>
      <FreeTable.Tbody>
        {table.columns.map((column) => (
          <FreeTable.Tr key={column.name}>
            <FreeTable.Td>
              <Group gap={8} wrap="nowrap">
                <Text size="sm">{column.name}</Text>
                {column.primary ? (
                  <Badge color="blue" size="xs" variant="light">
                    主键
                  </Badge>
                ) : null}
              </Group>
            </FreeTable.Td>
            <FreeTable.Td>
              <Text c="dimmed" size="sm">
                {column.type}
              </Text>
            </FreeTable.Td>
            <FreeTable.Td>
              <Text c="dimmed" size="sm">
                {column.nullable ? '是' : '否'}
              </Text>
            </FreeTable.Td>
            <FreeTable.Td>
              {column.default === null ? (
                <Text c="dimmed" size="sm">
                  {EMPTY_CELL}
                </Text>
              ) : (
                <FreeTruncatedText ellipsis="end" lines={2} text={column.default} />
              )}
            </FreeTable.Td>
            <FreeTable.Td>
              {column.comment ? (
                <FreeTruncatedText ellipsis="end" lines={2} text={column.comment} />
              ) : (
                <Text c="dimmed" size="sm">
                  {EMPTY_CELL}
                </Text>
              )}
            </FreeTable.Td>
          </FreeTable.Tr>
        ))}
      </FreeTable.Tbody>
    </FreeTable>
  </section>
);

export default ColumnsTable;
