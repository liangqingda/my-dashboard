/**
 * 结构视图：表的档位 / 体积 / 行数 + 列清单 + 索引清单。
 *
 * 只读；表大时整块滚动（两张表都用 `embedded`，滚动交给外面这一层，不再套两层滚动条）。
 */

import { useEffect } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  ScrollArea,
  Text,
} from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { onPageRefresh } from '@/utils/page-refresh';

import { useDbTable } from '../hooks/useDbTable';
import type { DbTarget } from '../types';
import { OBJECT_KIND_LABELS } from '../utils';

import styles from './index.scss';

type StructureTabProps = {
  /** 当前对象；为空时只给提示 */
  target: DbTarget | null;
};

const StructureTab = ({ target }: StructureTabProps) => {
  const { error, loading, reload, table } = useDbTable(target);

  useEffect(() => onPageRefresh(reload), [reload]);

  if (!target) {
    return (
      <FreeEmpty description="选中后这里显示列与索引" message="从左侧选一张表" />
    );
  }

  const retry = () => {
    void reload().catch(() => {
      // 失败已经落进 error
    });
  };

  let content: ReactNode;

  if (table) {
    content = (
      <ScrollArea className={styles.scroll} offsetScrollbars type="hover">
        <div className={styles.body}>
          {table.comment ? (
            <Text c="dimmed" size="sm">
              {table.comment}
            </Text>
          ) : null}
          <section className={styles.section}>
            <Text className={styles.sectionTitle} size="sm">
              {`列 · ${table.columns.length}`}
            </Text>
            <FreeTable compact embedded>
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
                  <FreeTable.Th scope="col">注释</FreeTable.Th>
                </FreeTable.Tr>
              </FreeTable.Thead>
              <FreeTable.Tbody>
                {table.columns.map((column) => (
                  <FreeTable.Tr key={column.name}>
                    <FreeTable.Td>
                      <Group gap={6} wrap="nowrap">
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
                          —
                        </Text>
                      ) : (
                        <FreeTruncatedText
                          ellipsis="end"
                          text={column.default}
                        />
                      )}
                    </FreeTable.Td>
                    <FreeTable.Td>
                      {column.comment ? (
                        <FreeTruncatedText
                          ellipsis="end"
                          text={column.comment}
                        />
                      ) : (
                        <Text c="dimmed" size="sm">
                          —
                        </Text>
                      )}
                    </FreeTable.Td>
                  </FreeTable.Tr>
                ))}
              </FreeTable.Tbody>
            </FreeTable>
          </section>
          <section className={styles.section}>
            <Text className={styles.sectionTitle} size="sm">
              {`索引 · ${table.indexes.length}`}
            </Text>
            {table.indexes.length === 0 ? (
              <FreeEmpty compact message="这张表没有索引" />
            ) : (
              <FreeTable compact embedded>
                <FreeTable.Thead>
                  <FreeTable.Tr>
                    <FreeTable.Th scope="col" style={{ width: '22%' }}>
                      索引名
                    </FreeTable.Th>
                    <FreeTable.Th scope="col">定义</FreeTable.Th>
                    <FreeTable.Th scope="col" style={{ width: '9%' }}>
                      扫描
                    </FreeTable.Th>
                    <FreeTable.Th scope="col" style={{ width: '9%' }}>
                      体积
                    </FreeTable.Th>
                  </FreeTable.Tr>
                </FreeTable.Thead>
                <FreeTable.Tbody>
                  {table.indexes.map((index) => (
                    <FreeTable.Tr key={index.name}>
                      <FreeTable.Td>
                        <Group gap={6} wrap="nowrap">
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
                        <FreeTruncatedText
                          ellipsis="end"
                          text={index.definition}
                        />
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
                    </FreeTable.Tr>
                  ))}
                </FreeTable.Tbody>
              </FreeTable>
            )}
          </section>
        </div>
      </ScrollArea>
    );
  } else if (loading) {
    content = (
      <div className={styles.center}>
        <Loader size="sm" />
      </div>
    );
  } else {
    content = <FreeEmpty message="还没有读到结构" />;
  }

  return (
    <div className={styles.tab}>
      <Group className={styles.header} justify="space-between" wrap="nowrap">
        <Group gap={8} wrap="nowrap">
          <Text className={styles.name} size="sm">
            {`${target.schema}.${target.name}`}
          </Text>
          {table ? (
            <>
              <Badge size="sm" variant="light">
                {OBJECT_KIND_LABELS[table.kind]}
              </Badge>
              <Text c="dimmed" size="xs">
                {`${table.totalPretty} · 活行 ${table.liveTuples} · 死行 ${table.deadTuples}`}
              </Text>
            </>
          ) : null}
        </Group>
        <FreeIconAction label="重新读取结构" onClick={retry}>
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
      {content}
    </div>
  );
};

export default StructureTab;
