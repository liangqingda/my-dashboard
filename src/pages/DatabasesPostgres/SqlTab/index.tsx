/**
 * SQL 台：预检 →（危险语句）确认 → 执行，结果按表格展示。
 *
 * 预检与执行都在服务端：分类、档位拦截、影响行数估算、危险判定由 `db-guard.ts` /
 * `db-execute.ts` 给，这里只决定流程——浏览档直接跑只读事务，编辑 / 管理档先预检，
 * 要确认的语句弹窗说明后果并要求手打表名。
 *
 * 历史只留在本次会话（切走页面就没了）：SQL 台是临时工作区，不承担存档；
 * 真正要留痕的写操作由服务端记进 `db-log.jsonl`，在「运维」页签里看。
 */

import { useCallback, useEffect, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  ScrollArea,
  Text,
  Textarea,
} from '@mantine/core';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import ConfirmExecuteModal from '../ConfirmExecuteModal';
import RowsTable from '../RowsTable';
import {
  MAX_SQL_LENGTH,
  SQL_HISTORY_LIMIT,
  SQL_PLACEHOLDER,
  STATEMENT_KIND_COLORS,
  STATEMENT_KIND_LABELS,
} from '../constants';
import { useDbSql } from '../hooks/useDbSql';
import type { DbExecution, DbMode, DbPreview } from '../types';

import styles from './index.scss';

type SqlTabProps = {
  /** 在哪个库上执行 */
  database: string;
  /** 当前档位 */
  mode: DbMode;
  /** 从别处带进来的语句（结构页的「在 SQL 台查询」）；`seq` 变了才覆盖编辑器 */
  draft?: { seq: number; sql: string } | null;
  /** 执行入口注册给父级：head 行的执行按钮调用它 */
  onRegisterRun: (run: (() => void) | null) => void;
  /** 执行进行中回传父级，驱动 head 行按钮的 loading */
  onBusyChange: (busy: boolean) => void;
};

/** 需要确认时暂存的一次执行 */
type PendingRun = {
  /** 预检结果 */
  preview: DbPreview;
  /** 待执行语句 */
  sql: string;
};

/** 执行结果的摘要：command + 影响行数，多语句逐条列 */
const summarize = (execution: DbExecution): string => {
  if (execution.statements.length === 1) {
    const [only] = execution.statements;

    return `${only.command} · ${only.affected} 行`;
  }

  return execution.statements
    .map((item) => `${item.command} ${item.affected}`)
    .join(' · ');
};

const SqlTab = ({ database, draft, mode, onBusyChange, onRegisterRun }: SqlTabProps) => {
  const [history, setHistory] = useState<string[]>([]);
  const [pending, setPending] = useState<PendingRun | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const { error, execute, execution, loading, prepare, reset } = useDbSql();

  // 换库 / 换档位就把上一条结果清掉：留着会让人以为结果属于当前这一档
  useEffect(() => reset(), [database, mode, reset]);

  /**
   * 结构页带过来的语句直接铺进编辑器（不自动执行，让人先看一眼表名）。
   * 值跟着 `draft.seq` 存：新的一次带入 `seq` 变了，编辑器自然换成新语句，
   * 不必在 effect 里同步一份。
   */
  const [sqlState, setSqlState] = useState({ seq: 0, text: '' });
  const draftSeq = draft?.seq ?? sqlState.seq;
  const sql = draft && draft.seq !== sqlState.seq ? draft.sql : sqlState.text;

  const setSql = (text: string) => {
    setSqlState({ seq: draftSeq, text });
  };

  const run = useCallback(
    async (text: string, confirm?: string) => {
      const result = await execute(database, text, mode, { confirm });

      if (result) {
        setPending(null);
        setBlocked(null);
        setHistory((current) => [text, ...current.filter((item) => item !== text)].slice(0, SQL_HISTORY_LIMIT));
      }
    },
    [execute, database, mode],
  );

  /**
   * 点执行：浏览档直接跑；其余档先预检，被拦就说明原因，要确认就弹窗。
   */
  const start = useCallback(async () => {
    const text = sql.trim();

    if (!text || loading) {
      return;
    }

    setBlocked(null);

    if (mode === 'browse') {
      await run(text);

      return;
    }

    const preview = await prepare(database, text, mode);

    if (!preview) {
      return;
    }

    if (!preview.allowed) {
      setBlocked(preview.reason);

      return;
    }

    if (preview.requiresConfirm) {
      setPending({ preview, sql: text });

      return;
    }

    await run(text);
  }, [sql, loading, mode, database, run, prepare]);

  // 只在输入框里接 ⌘/Ctrl + Enter，不挂全局按键
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void start();
    }
  };

  const busy = loading || pending !== null;

  /** 把执行入口与进行中状态注册给父级 head 行的按钮；切走页签时清空 */
  useEffect(() => {
    onRegisterRun(start);
    onBusyChange(busy);

    return () => {
      onRegisterRun(null);
      onBusyChange(false);
    };
  }, [onRegisterRun, onBusyChange, start, busy]);

  let resultContent: ReactNode = null;

  if (execution?.result) {
    resultContent = (
      <RowsTable
        columns={execution.result.columns}
        emptyMessage="语句执行成功，没有返回行"
        rows={execution.result.rows}
      />
    );
  } else if (execution) {
    resultContent = (
      <FreeEmpty
        description="这类语句不返回行，影响行数看下面的摘要"
        message="执行完成"
      />
    );
  } else if (loading) {
    resultContent = (
      <div className={styles.center}>
        <Loader size="sm" />
      </div>
    );
  } else if (!error) {
    resultContent = (
      <FreeEmpty
        description={
          mode === 'browse' ? '只读事务，写语句会被拒绝' : '多语句共用一条事务，要么全成要么全不成'
        }
        message="执行一条语句看结果"
      />
    );
  }

  const result = execution?.result ?? null;
  const footerText = execution
    ? `${result ? `${result.rowCount} 行` : summarize(execution)} · ${execution.durationMs} ms`
    : '';

  return (
    <div className={styles.tab}>
      <Textarea
        aria-label="SQL 语句"
        autosize
        className={styles.editor}
        maxLength={MAX_SQL_LENGTH}
        maxRows={14}
        minRows={5}
        onChange={(event) => setSql(event.currentTarget.value)}
        onKeyDown={handleKeyDown}
        placeholder={SQL_PLACEHOLDER}
        value={sql}
      />
      {blocked ? (
        <Alert color="orange" title="这一档不能执行" variant="light">
          <Text size="sm">{blocked}</Text>
        </Alert>
      ) : null}
      {error ? (
        <Alert color="red" title="执行失败" variant="light">
          <Text className={styles.errorText} size="sm">
            {error}
          </Text>
        </Alert>
      ) : null}
      {execution?.note ? (
        <Alert color="yellow" title="旁路提示" variant="light">
          <Text size="sm">{execution.note}</Text>
        </Alert>
      ) : null}
      <div className={styles.result}>{resultContent}</div>
      <Group justify="space-between" wrap="nowrap">
        <Text c="dimmed" size="xs">
          {result?.truncated ? `${footerText}（结果已截断）` : footerText}
        </Text>
        {execution ? (
          <Text c="dimmed" size="xs">
            {execution.snapshot ? `执行前快照：${execution.snapshot.path}` : '执行前未做快照'}
          </Text>
        ) : null}
      </Group>
      {history.length > 0 && !result ? (
        <ScrollArea className={styles.history} offsetScrollbars type="hover">
          <Group gap={6} wrap="wrap">
            {history.map((item) => (
              <Button
                className={styles.historyItem}
                key={item}
                onClick={() => setSql(item)}
                size="compact-xs"
                variant="light"
              >
                <FreeTruncatedText ellipsis="end" text={item.replace(/\s+/gu, ' ')} />
              </Button>
            ))}
          </Group>
        </ScrollArea>
      ) : null}
      <ConfirmExecuteModal
        confirmLabel="执行"
        description={
          <div className={styles.confirmBody}>
            <Text size="sm">
              {`${STATEMENT_KIND_LABELS[pending?.preview.kind ?? 'read']}语句，共 ${pending?.preview.statements.length ?? 0} 条`}
            </Text>
            {pending && pending.preview.estimate !== null ? (
              <Text c="dimmed" size="xs">
                {`预计影响 ${pending.preview.estimate.toLocaleString('zh-CN')} 行`}
              </Text>
            ) : null}
            {pending?.preview.bare ? (
              <Text c="dimmed" size="xs">
                其中有不进事务的语句：失败可能停在半途，已成功的部分不会回滚
              </Text>
            ) : null}
            <Group gap={6} mt={8} wrap="wrap">
              {pending?.preview.statements.flatMap((statement) =>
                statement.danger.map((danger) => (
                  <Badge
                    color={STATEMENT_KIND_COLORS[statement.kind]}
                    key={`${statement.kind}-${danger}`}
                    size="sm"
                    variant="light"
                  >
                    {danger}
                  </Badge>
                )),
              )}
            </Group>
            {pending ? (
              <Text c="dimmed" mt={8} size="xs">
                执行前会给这个库做一次 pg_dump 快照，路径会在执行后显示
              </Text>
            ) : null}
          </div>
        }
        error={error}
        loading={loading}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) {
            void run(pending.sql, pending.preview.confirmPhrase);
          }
        }}
        opened={pending !== null}
        phrase={pending?.preview.confirmPhrase ?? ''}
        title="这条语句会改数据 / 结构"
      />
    </div>
  );
};

export default SqlTab;
