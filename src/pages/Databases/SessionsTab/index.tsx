/**
 * 会话视图：`pg_stat_activity` 里正在连着的客户端，用来看看谁在跑、有没有卡住的语句。
 *
 * 不进页面就没人读、也不轮询：只有进页面和手动刷新两个时机取数。
 */

import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Alert, Button, Group, Loader, Text } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { onPageRefresh } from '@/utils/page-refresh';

import { useDbSessions } from '../hooks/useDbSessions';

import styles from './index.scss';

/** 等待事件两段拼起来才完整（类型 + 具体事件） */
const waitTextOf = (waitType: string | null, waitEvent: string | null) => {
  if (!waitType && !waitEvent) {
    return '—';
  }

  return [waitType, waitEvent].filter(Boolean).join(' · ');
};

const SessionsTab = () => {
  const { error, loading, reload, sessions } = useDbSessions();

  useEffect(() => onPageRefresh(reload), [reload]);

  const refresh = () => {
    void reload().catch(() => {
      // 失败已经落进 error
    });
  };

  let tableContent: ReactNode;

  if (loading && sessions.length === 0) {
    tableContent = (
      <div className={styles.center}>
        <Loader size="sm" />
      </div>
    );
  } else if (sessions.length === 0) {
    tableContent = (
      <FreeEmpty
        description="只有本机工具连上来时才会出现会话"
        message="没有客户端连接"
      />
    );
  } else {
    tableContent = (
      <FreeTable tabularNums>
        <FreeTable.Thead>
          <FreeTable.Tr>
            <FreeTable.Th scope="col" style={{ width: '6%' }}>
              pid
            </FreeTable.Th>
            <FreeTable.Th scope="col" style={{ width: '10%' }}>
              用户
            </FreeTable.Th>
            <FreeTable.Th scope="col" style={{ width: '10%' }}>
              库
            </FreeTable.Th>
            <FreeTable.Th scope="col" style={{ width: '9%' }}>
              状态
            </FreeTable.Th>
            <FreeTable.Th scope="col" style={{ width: '15%' }}>
              等待
            </FreeTable.Th>
            <FreeTable.Th scope="col" style={{ width: '7%' }}>
              已跑
            </FreeTable.Th>
            <FreeTable.Th scope="col">语句</FreeTable.Th>
          </FreeTable.Tr>
        </FreeTable.Thead>
        <FreeTable.Tbody>
          {sessions.map((session) => (
            <FreeTable.Tr key={session.pid}>
              <FreeTable.Td>
                <Text size="sm">{session.pid}</Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <Text c="dimmed" size="sm">
                  {session.username ?? '—'}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <Text c="dimmed" size="sm">
                  {session.database ?? '—'}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <Text size="sm">{session.state ?? '—'}</Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <FreeTruncatedText
                  ellipsis="end"
                  text={waitTextOf(session.waitType, session.waitEvent)}
                />
              </FreeTable.Td>
              <FreeTable.Td>
                <Text c="dimmed" size="sm">
                  {session.querySeconds === null
                    ? '—'
                    : `${session.querySeconds}s`}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                {session.query ? (
                  <FreeTruncatedText ellipsis="end" text={session.query} />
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
    );
  }

  return (
    <div className={styles.tab}>
      <Group className={styles.header} justify="space-between" wrap="nowrap">
        <Text c="dimmed" size="xs">
          {loading ? '读取中…' : `当前 ${sessions.length} 个客户端连接`}
        </Text>
        <FreeIconAction label="刷新会话" onClick={refresh}>
          <IconRefresh size={16} stroke={1.9} />
        </FreeIconAction>
      </Group>
      {error ? (
        <Alert color="red" title="读取失败" variant="light">
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm">{error}</Text>
            <Button onClick={refresh} size="xs" variant="white">
              重试
            </Button>
          </Group>
        </Alert>
      ) : null}
      <div className={styles.tableWrap}>{tableContent}</div>
    </div>
  );
};

export default SessionsTab;
