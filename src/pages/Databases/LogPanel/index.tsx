/**
 * 执行日志面板：谁在哪个库跑了什么、成没成、多久、有没有留快照。
 *
 * 服务端把日志写在 `~/.config/my-dashboard/db-log.jsonl`，这里只读最近 N 条（新的在前）。
 */

import { Alert, Text } from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { formatDateTime } from '@/utils/format';

import { STATEMENT_KIND_COLORS, STATEMENT_KIND_LABELS } from '../constants';
import type { DbLogEntry } from '../types';

import styles from './index.scss';

type LogPanelProps = {
  /** 新的在前 */
  entries: DbLogEntry[];
};

const LogPanel = ({ entries }: LogPanelProps) => {
  if (entries.length === 0) {
    return (
      <FreeEmpty
        compact
        description="写操作与危险语句会记在这里，只读查询不记"
        message="还没有执行记录"
      />
    );
  }

  return (
    <FreeTable compact embedded tabularNums>
      <FreeTable.Thead>
        <FreeTable.Tr>
          <FreeTable.Th scope="col" style={{ width: '15%' }}>
            时间
          </FreeTable.Th>
          <FreeTable.Th scope="col" style={{ width: '8%' }}>
            档位
          </FreeTable.Th>
          <FreeTable.Th scope="col" style={{ width: '7%' }}>
            类别
          </FreeTable.Th>
          <FreeTable.Th scope="col" style={{ width: '7%' }}>
            结果
          </FreeTable.Th>
          <FreeTable.Th scope="col" style={{ width: '8%' }}>
            耗时
          </FreeTable.Th>
          <FreeTable.Th scope="col">语句</FreeTable.Th>
        </FreeTable.Tr>
      </FreeTable.Thead>
      <FreeTable.Tbody>
        {entries.map((entry) => (
          <FreeTable.Tr key={`${entry.at}-${entry.durationMs}-${entry.sql}`}>
            <FreeTable.Td>
              <Text c="dimmed" size="xs">
                {formatDateTime(entry.at)}
              </Text>
            </FreeTable.Td>
            <FreeTable.Td>
              <Text c="dimmed" size="xs">
                {entry.mode}
              </Text>
            </FreeTable.Td>
            <FreeTable.Td>
              <Text c={STATEMENT_KIND_COLORS[entry.kind]} size="xs">
                {STATEMENT_KIND_LABELS[entry.kind]}
              </Text>
            </FreeTable.Td>
            <FreeTable.Td>
              <Text c={entry.ok ? 'teal' : 'red'} size="xs">
                {entry.ok ? '成功' : '失败'}
              </Text>
            </FreeTable.Td>
            <FreeTable.Td>
              <Text c="dimmed" size="xs">
                {`${entry.durationMs}ms`}
              </Text>
            </FreeTable.Td>
            <FreeTable.Td>
              <div className={styles.logCell}>
                <FreeTruncatedText ellipsis="end" text={entry.sql} />
                {entry.message ? (
                  <Alert color="red" p={4} variant="light">
                    <Text size="xs">{entry.message}</Text>
                  </Alert>
                ) : null}
                {entry.snapshot ? (
                  <Text c="dimmed" size="xs">
                    {`快照：${entry.snapshot}`}
                  </Text>
                ) : null}
              </div>
            </FreeTable.Td>
          </FreeTable.Tr>
        ))}
      </FreeTable.Tbody>
    </FreeTable>
  );
};

export default LogPanel;
