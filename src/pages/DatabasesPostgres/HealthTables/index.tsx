/**
 * 运维页签的三张读表：表健康、未使用索引、锁。
 *
 * 都只是「看」：表健康与未使用索引给人判断该 VACUUM 还是该删索引，
 * 锁用来找谁卡住了谁（真要断开会话去「会话」页签）。
 */

import { Group, Text } from '@mantine/core';
import { IconCopy } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { EMPTY_CELL } from '@/utils/empty-cell';
import { formatDateTime } from '@/utils/format';

import type { DbHealth } from '../types';
import { identifierOf } from '../utils';

import styles from './index.scss';

type HealthTablesProps = {
  /** 实例健康快照 */
  health: DbHealth;
  /** 复制一段语句（删索引那条） */
  onCopy: (sql: string, label: string) => void;
};

const HealthTables = ({ health, onCopy }: HealthTablesProps) => (
  <>
    <section className={styles.section}>
      <Group justify="space-between" wrap="nowrap">
        <Text className={styles.sectionTitle} size="sm">
          {`表健康 · ${health.tables.length}`}
        </Text>
        <Text c="dimmed" size="xs">
          死行多说明该 VACUUM，顺序扫描多说明缺索引
        </Text>
      </Group>
      {health.tables.length === 0 ? (
        <FreeEmpty compact message="这个库还没有用户表" />
      ) : (
        <FreeTable embedded tabularNums>
          <FreeTable.Thead>
            <FreeTable.Tr>
              <FreeTable.Th scope="col" style={{ width: '38%' }}>
                表
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '9%' }}>
                活行
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '9%' }}>
                死行
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '11%' }}>
                顺序 / 索引
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '18%' }}>
                最近 VACUUM
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '10%' }}>
                体积
              </FreeTable.Th>
            </FreeTable.Tr>
          </FreeTable.Thead>
          <FreeTable.Tbody>
            {health.tables.map((table) => (
              <FreeTable.Tr key={`${table.schema}.${table.name}`}>
                <FreeTable.Td>
                  <FreeTruncatedText
                    ellipsis="end"
                    lines={2}
                    text={`${table.schema}.${table.name}`}
                  />
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text size="sm">{table.liveTuples.toLocaleString('zh-CN')}</Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c={table.deadTuples > 1000 ? 'orange' : 'dimmed'} size="sm">
                    {table.deadTuples.toLocaleString('zh-CN')}
                  </Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c="dimmed" size="sm">
                    {`${table.seqScans.toLocaleString('zh-CN')} / ${table.indexScans.toLocaleString('zh-CN')}`}
                  </Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c="dimmed" size="xs">
                    {table.lastVacuum ? formatDateTime(table.lastVacuum) : '从未'}
                  </Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c="dimmed" size="sm">
                    {table.sizePretty}
                  </Text>
                </FreeTable.Td>
              </FreeTable.Tr>
            ))}
          </FreeTable.Tbody>
        </FreeTable>
      )}
    </section>
    <section className={styles.section}>
      <Group justify="space-between" wrap="nowrap">
        <Text className={styles.sectionTitle} size="sm">
          {`未使用的索引 · ${health.unusedIndexes.length}`}
        </Text>
        <Text c="dimmed" size="xs">
          一次都没被扫过，占体积也拖慢写入
        </Text>
      </Group>
      {health.unusedIndexes.length === 0 ? (
        <FreeEmpty compact message="没有从未被使用的索引" />
      ) : (
        <FreeTable embedded>
          <FreeTable.Thead>
            <FreeTable.Tr>
              <FreeTable.Th scope="col" style={{ width: '32%' }}>
                索引
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '12%' }}>
                体积
              </FreeTable.Th>
              <FreeTable.Th scope="col">
                表
              </FreeTable.Th>
              <FreeTable.ActionTh scope="col" style={{ width: '64px' }}>
                操作
              </FreeTable.ActionTh>
            </FreeTable.Tr>
          </FreeTable.Thead>
          <FreeTable.Tbody>
            {health.unusedIndexes.map((index) => (
              <FreeTable.Tr key={`${index.schema}.${index.name}`}>
                <FreeTable.Td>
                  <Text size="sm">{index.name}</Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c="dimmed" size="sm">
                    {index.sizePretty}
                  </Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c="dimmed" size="sm">
                    {`${index.schema}.${index.table}`}
                  </Text>
                </FreeTable.Td>
                <FreeTable.ActionTd>
                  <FreeTable.ActionGroup>
                    <FreeIconAction
                      label="复制删这条索引的语句"
                      onClick={() =>
                        onCopy(
                          `drop index ${identifierOf(index.schema)}.${identifierOf(index.name)};`,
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
    <section className={styles.section}>
      <Group justify="space-between" wrap="nowrap">
        <Text className={styles.sectionTitle} size="sm">
          {`锁 · ${health.locks.length}`}
        </Text>
        <Text c="dimmed" size="xs">
          要断开会话去「会话」页签
        </Text>
      </Group>
      {health.locks.length === 0 ? (
        <FreeEmpty compact message="当前没有锁" />
      ) : (
        <FreeTable embedded tabularNums>
          <FreeTable.Thead>
            <FreeTable.Tr>
              <FreeTable.Th scope="col" style={{ width: '8%' }}>
                pid
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '10%' }}>
                用户
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '22%' }}>
                对象
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '14%' }}>
                模式
              </FreeTable.Th>
              <FreeTable.Th scope="col" style={{ width: '8%' }}>
                状态
              </FreeTable.Th>
              <FreeTable.Th scope="col">
                语句
              </FreeTable.Th>
            </FreeTable.Tr>
          </FreeTable.Thead>
          <FreeTable.Tbody>
            {health.locks.map((lock) => (
              <FreeTable.Tr
                key={`${lock.pid}-${lock.lockType}-${lock.relation ?? ''}-${lock.mode}`}
              >
                <FreeTable.Td>
                  <Text size="sm">{lock.pid}</Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c="dimmed" size="sm">
                    {lock.username ?? EMPTY_CELL}
                  </Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <FreeTruncatedText
                    ellipsis="end"
                    lines={2}
                    text={lock.relation ?? lock.lockType}
                  />
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text size="xs">{lock.mode}</Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  <Text c={lock.granted ? 'dimmed' : 'orange'} size="xs">
                    {lock.granted ? '持有' : '等待'}
                  </Text>
                </FreeTable.Td>
                <FreeTable.Td>
                  {lock.query ? (
                    <FreeTruncatedText ellipsis="end" lines={2} text={lock.query} />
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
      )}
    </section>
  </>
);

export default HealthTables;
