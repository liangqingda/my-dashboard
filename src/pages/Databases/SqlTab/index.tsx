/**
 * 只读 SQL 台：在选中的库上手动执行一条语句，结果按表格展示。
 *
 * 写语句不是靠前端拦，而是服务端在 `BEGIN READ ONLY` 里跑、由 Postgres 自己拒绝；
 * 这里只负责把拒绝原因原样显示出来。
 */

import { useEffect, useState } from 'react';
import type { ReactNode , KeyboardEvent } from 'react';
import { Alert, Button, Group, Loader, Text, Textarea } from '@mantine/core';
import { IconPlayerPlay } from '@tabler/icons-react';

import FreeEmpty from '@/components/feedback/FreeEmpty';

import RowsTable from '../RowsTable';
import { MAX_SQL_LENGTH, SQL_PLACEHOLDER } from '../constants';
import { useDbQuery } from '../hooks/useDbQuery';

import styles from './index.scss';

type SqlTabProps = {
  /** 在哪个库上执行 */
  database: string;
};

const SqlTab = ({ database }: SqlTabProps) => {
  const [sql, setSql] = useState('');
  const { error, loading, reset, result, run } = useDbQuery();

  // 换库就把上一条结果清掉：留着会让人以为表格是这个库的
  useEffect(() => reset(), [database, reset]);

  const execute = () => {
    const text = sql.trim();

    if (!text || loading) {
      return;
    }

    void run(database, text);
  };

  // 只在输入框里接 ⌘/Ctrl + Enter，不挂全局按键
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      execute();
    }
  };

  let resultContent: ReactNode = null;

  if (result) {
    resultContent = (
      <RowsTable
        columns={result.columns}
        emptyMessage="语句执行成功，没有返回行"
        rows={result.rows}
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
        description="只读事务，写语句会被拒绝"
        message="执行一条查询看结果"
      />
    );
  }

  let footerText = '';

  if (result) {
    const cut = result.truncated ? '（已截断）' : '';

    footerText = `返回 ${result.rowCount} 行${cut} · ${result.durationMs} ms`;
  }

  return (
    <div className={styles.tab}>
      <Group justify="space-between" wrap="nowrap">
        <Text c="dimmed" size="xs">
          {`在 ${database} 上以只读事务执行 · ⌘/Ctrl + Enter 运行 · 写语句会被数据库拒绝`}
        </Text>
        <Button
          leftSection={<IconPlayerPlay size={14} stroke={1.9} />}
          loading={loading}
          onClick={execute}
          size="xs"
          variant="default"
        >
          执行
        </Button>
      </Group>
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
      {error ? (
        <Alert color="red" title="执行失败" variant="light">
          <Text className={styles.errorText} size="sm">
            {error}
          </Text>
        </Alert>
      ) : null}
      <div className={styles.result}>{resultContent}</div>
      {footerText ? (
        <Text c="dimmed" size="xs">
          {footerText}
        </Text>
      ) : null}
    </div>
  );
};

export default SqlTab;
