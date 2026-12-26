/**
 * 会话视图：`pg_stat_activity` 里正在连着的客户端，用来看看谁在跑、有没有卡住的语句。
 *
 * 不进页面就没人读、也不轮询：只有进页面和手动刷新两个时机取数。
 * 管理档下每个会话多一个「终止」：确认窗里写清 pid、库与语句，终止后刷新清单。
 */

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Button, Group, Text } from '@mantine/core';
import { IconPlugX, IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import ContentLoader from '@/components/feedback/ContentLoader';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import ConfirmModal from '@/components/modals/ConfirmModal';
import { useMounted } from '@/hooks/useMounted';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { EMPTY_CELL } from '@/utils/empty-cell';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';

import { useDbSessions } from '../hooks/useDbSessions';
import type { DbMode } from '../types';
import { terminateDbSession } from '../utils/api';

import styles from './index.scss';

/** 等待事件两段拼起来才完整（类型 + 具体事件） */
const waitTextOf = (waitType: string | null, waitEvent: string | null) => {
  if (!waitType && !waitEvent) {
    return EMPTY_CELL;
  }

  return [waitType, waitEvent].filter(Boolean).join(' · ');
};

type SessionsTabProps = {
  /** 当前档位：管理档才给终止 */
  mode: DbMode;
};

const SessionsTab = ({ mode }: SessionsTabProps) => {
  const { error, loading, reload, sessions } = useDbSessions();
  const mounted = useMounted();
  const [confirming, setConfirming] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => onPageRefresh(reload), [reload]);

  const refresh = () => {
    void reload().catch(() => {
      // 失败已经落进 error
    });
  };

  const canAdmin = mode === 'admin';
  const target = sessions.find((session) => session.pid === confirming) ?? null;

  const terminate = async () => {
    if (confirming === null) {
      return;
    }

    setRunning(true);
    setActionError(null);

    try {
      const payload = await terminateDbSession(confirming, mode);

      if (!mounted.current) {
        return;
      }

      notify({
        color: payload.terminated ? 'teal' : 'yellow',
        message: payload.terminated ? `已终止 ${confirming}` : `${confirming} 已经自己结束了`,
      });
      setConfirming(null);
      await reload();
    } catch (caught) {
      if (mounted.current) {
        setActionError(caught instanceof Error ? caught.message : '终止失败');
      }
    } finally {
      if (mounted.current) {
        setRunning(false);
      }
    }
  };

  let tableContent: ReactNode;

  if (loading && sessions.length === 0) {
    tableContent = <ContentLoader label="正在读取会话" />;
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
            <FreeTable.ActionTh scope="col" style={{ width: '64px' }}>
              操作
            </FreeTable.ActionTh>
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
                  {session.username ?? EMPTY_CELL}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <Text c="dimmed" size="sm">
                  {session.database ?? EMPTY_CELL}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <Text size="sm">{session.state ?? EMPTY_CELL}</Text>
              </FreeTable.Td>
              <FreeTable.Td>
                <FreeTruncatedText
                  ellipsis="end"
                  lines={2}
                  text={waitTextOf(session.waitType, session.waitEvent)}
                />
              </FreeTable.Td>
              <FreeTable.Td>
                <Text c="dimmed" size="sm">
                  {session.querySeconds === null ? EMPTY_CELL : `${session.querySeconds}s`}
                </Text>
              </FreeTable.Td>
              <FreeTable.Td>
                {session.query ? (
                  <FreeTruncatedText ellipsis="end" lines={2} text={session.query} />
                ) : (
                  <Text c="dimmed" size="sm">
                    {EMPTY_CELL}
                  </Text>
                )}
              </FreeTable.Td>
              <FreeTable.ActionTd>
                <FreeTable.ActionGroup>
                  <FreeIconAction
                    disabled={!canAdmin}
                    label={canAdmin ? '终止这个会话' : '终止会话需要管理档'}
                    onClick={() => {
                      setActionError(null);
                      setConfirming(session.pid);
                    }}
                    size="xs"
                    tone="danger"
                  >
                    <IconPlugX size={14} stroke={1.9} />
                  </FreeIconAction>
                </FreeTable.ActionGroup>
              </FreeTable.ActionTd>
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
          {loading
            ? '读取中…'
            : `当前 ${sessions.length} 个客户端连接${canAdmin ? '' : ' · 终止会话需要管理档'}`}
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
      <ConfirmModal
        confirmLabel="终止"
        danger
        description={
          <div className={styles.confirmBody}>
            <Text size="sm">
              {`断掉 pid ${confirming ?? '—'}（${target?.database ?? '未知库'}）的连接：它正在跑的语句会被中断，事务回滚。`}
            </Text>
            {target?.query ? (
              <Text c="dimmed" className={styles.queryText} size="xs">
                {target.query}
              </Text>
            ) : null}
            {actionError ? (
              <Alert color="red" title="没有终止" variant="light">
                <Text className={styles.queryText} size="sm">
                  {actionError}
                </Text>
              </Alert>
            ) : null}
          </div>
        }
        loading={running}
        onCancel={() => setConfirming(null)}
        onConfirm={() => void terminate()}
        opened={confirming !== null}
        title="终止这个会话？"
      />
    </div>
  );
};

export default SessionsTab;
