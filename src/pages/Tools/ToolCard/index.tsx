/**
 * 工具卡片：一张可点的命令入口——标题、说明、平台标记与尾部输出。
 *
 * 整块卡片就是触发按钮：点卡片任意位置执行命令，不再单放一颗按钮；执行中卡片转 loading，
 * 结束后把退出码与尾部输出留在卡片下方。同一时刻只跑一条，另一条在跑时本卡片禁用。
 */

import { useState } from 'react';
import { Badge, Group, UnstyledButton, Text } from '@mantine/core';
import { IconDeviceMobile, IconLoader } from '@tabler/icons-react';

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

  let actionHint = '点击执行安装';

  if (blocked) {
    actionHint = '这条命令只能在 macOS 上执行';
  } else if (running) {
    actionHint = '正在执行';
  }

  return (
    <UnstyledButton
      aria-label={`${entry.title}：${actionHint}`}
      className={styles.card}
      data-blocked={blocked}
      disabled={runDisabled}
      onClick={() => void handleRun()}
      type="button"
    >
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap">
          <Text fw={600} size="sm">
            {entry.title}
          </Text>
          <Badge color="gray" size="xs" variant="light">
            {entry.platform === 'darwin' ? '仅 macOS' : '本机'}
          </Badge>
        </Group>

        <span className={styles.action}>
          {running ? <IconLoader aria-hidden="true" className={styles.busy} size={16} /> : <IconDeviceMobile aria-hidden="true" size={16} />}
        </span>
      </Group>

      <Text c="dimmed" size="xs">
        {entry.description}
      </Text>

      {outcome ? (
        <div className={styles.log} data-ok={outcome.ok}>
          <pre className={styles.logText}>{outcome.output || outcome.message}</pre>
        </div>
      ) : null}
    </UnstyledButton>
  );
};

export default ToolCard;
