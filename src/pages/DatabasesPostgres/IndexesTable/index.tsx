/**
 * 结构页的索引清单：定义、扫描次数、体积，附一句复制出来的 `drop index`。
 */

import { Badge, Group, Text } from '@mantine/core';
import { IconCopy } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { EMPTY_CELL } from '@/utils/empty-cell';

import type { DbTable } from '../types';
import { identifierOf } from '../utils';

import styles from './index.scss';

type IndexesTableProps = {
  /** 当前表的结构 */
  table: DbTable;
  /** 复制一段语句 */
  onCopy: (sql: string, label: string) => void;
};

const IndexesTable = ({ onCopy, table }: IndexesTableProps) => (
  <section className={styles.section}>
    <Text className={styles.sectionTitle} size="sm">
      {`索引 · ${table.indexes.length}`}
    </Text>
    {table.indexes.length === 0 ? (
      <FreeEmpty compact message="这张表没有索引" />
    ) : (
      <FreeTable embedded>
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th scope="col" style={{ width: '22%' }}>
              索引名
            </FreeTable.Th>
            <FreeTable.Th scope="col" style={{ width: '9%' }}>
              扫描
            </FreeTable.Th>
            <FreeTable.Th scope="col" style={{ width: '9%' }}>
              体积
            </FreeTable.Th>
            <FreeTable.Th scope="col">
              定义
            </FreeTable.Th>
            <FreeTable.ActionTh scope="col" style={{ width: '64px' }}>
              操作
            </FreeTable.ActionTh>
          </FreeTable.Tr>
        </FreeTable.Thead>
        <FreeTable.Tbody>
          {table.indexes.map((index) => (
            <FreeTable.Tr key={index.name}>
              <FreeTable.Td>
                <Group gap={8} wrap="nowrap">
                  <Text size="sm">{index.name}</Text>
                  {index.primary ? (
                    <Badge color="blue" size="xs" variant="light">
                      主键
                    </Badge>
                  ) : null}
                  {index.unique && !index.primary ? (
                    <Badge color="teal" size="xs" variant="light">
                      唯一
                    </Badge>
                  ) : null}
                </Group>
              </FreeTable.Td>
              <FreeTable.Td>
                <Text c="dimmed" size="sm">
                  {index.scans}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <Text c="dimmed" size="sm">
                  {index.sizePretty}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <FreeTruncatedText
                  ellipsis="end"
                  lines={2}
                  text={index.definition || EMPTY_CELL}
                />
              </FreeTable.Td>
              <FreeTable.ActionTd>
                <FreeTable.ActionGroup>
                  <FreeIconAction
                    label="复制删这条索引的语句"
                    onClick={() =>
                      onCopy(
                        `drop index ${identifierOf(table.schema)}.${identifierOf(index.name)};`,
                        ` drop index ${index.name}`,
                      )
                    }
                    size="xs"
                  >
                    <IconCopy size={13} stroke={1.9} />
                  </FreeIconAction>
                </FreeTable.ActionGroup>
              </FreeTable.ActionTd>
            </FreeTable.Tr>
          ))}
        </FreeTable.Tbody>
      </FreeTable>
    )}
  </section>
);

export default IndexesTable;
