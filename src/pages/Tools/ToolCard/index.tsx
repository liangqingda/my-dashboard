/**
 * 工具卡片：一条命令的标题、说明、执行按钮与尾部输出。
 *
 * 命令跑完即退出：执行中按钮转 loading，结束后把退出码与尾部输出留在卡片下方；
 * 成功 / 失败另弹一条提示。同一时刻只跑一条，另一条在跑时本卡片按钮禁用。
 */

import { useState } from 'react';
import { Badge, Button, Group, Text, Tooltip } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';

import type { ToolRunOutcome } from '@/contracts/tools';
import { runToolCommand } from '@/services/tools';
import { isDarwinLocal } from '@/utils/app-mode';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import type { ToolCardProps } from './types';

import styles from './index.scss';

const ToolCard = ({ entry, running, anotherRunning, onStart, onEnd }: ToolCardProps) => {
  const [outcome, setOutcome] = useState<ToolRunOutcome | null>(null);

  /** 仅 macOS 链路的命令在非 macOS 本机上不出可执行入口 */
  const blocked = entry.platform === 'darwin' && !isDarwinLocal();

  const handleRun = async () => {
    setOutcome(null);
    onStart(entry.id);

    try {
      const result = await runToolCommand(entry.id);

      setOutcome(result);

      if (result.ok) {
        notify({
          title: '执行完成',
          message: result.message || '命令已成功退出',
          color: 'teal',
          autoClose: 4000,
        });
      } else {
        notify({
          title: '执行失败',
          message: result.message || '命令未成功退出',
          color: 'red',
          autoClose: false,
        });
      }
    } catch (err) {
      const message = getErrorMessage(err, '执行工具命令失败');

      setOutcome({ ok: false, exitCode: null, durationMs: 0, output: '', message });
      notify({ title: '执行失败', message, color: 'red', autoClose: false });
    } finally {
      onEnd();
    }
  };

  const runDisabled = running || anotherRunning || blocked;

  return (
    <div className={styles.card}>
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap">
          <Text fw={600} size="sm">
            {entry.title}
          </Text>
          <Badge color="gray" size="xs" variant="light">
            {entry.platform === 'darwin' ? '仅 macOS' : '本机'}
          </Badge>
        </Group>

        <Tooltip label={blocked ? '这条命令只能在 macOS 上执行' : undefined}>
          <Button
            disabled={runDisabled}
            leftSection={<IconDownload size={14} />}
            loading={running}
            onClick={() => void handleRun()}
            size="xs"
            variant="light"
          >
            {running ? '执行中' : '执行'}
          </Button>
        </Tooltip>
      </Group>

      <Text c="dimmed" size="xs">
        {entry.description}
      </Text>

      {outcome ? (
        <div className={styles.log} data-ok={outcome.ok}>
          <pre className={styles.logText}>{outcome.output || outcome.message}</pre>
        </div>
      ) : null}
    </div>
  );
};

export default ToolCard;
