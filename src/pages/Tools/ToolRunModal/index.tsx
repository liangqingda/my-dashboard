/**
 * 运行日志弹窗：一次安装的进度与结果，也用来翻最近一次的安装日志。
 *
 * 关掉弹窗不会停命令：进程与进度都归后端，页面这一层照常轮询，
 * 卡片右上角的安装按钮继续转圈，重新打开拿到的还是这份日志。
 * 底部只留一颗「关闭」——重跑回卡片点，这里不重复放动作。
 */

import { Badge, Button, Text } from '@mantine/core';

import FreeModal from '@/components/modals/FreeModal';

import { STATUS_BADGES } from '../constants';

import RunLog from './RunLog';
import type { ToolRunModalProps } from './types';
import { resolveRunMetaText } from './utils';

import styles from './index.scss';

const ToolRunModal = ({ loading, onClose, opened, run, title }: ToolRunModalProps) => {
  const badge = run === undefined ? null : STATUS_BADGES[run.status];

  return (
    <FreeModal
      backToTop={false}
      closeLabel="关闭运行日志"
      frame="fixed"
      onClose={onClose}
      opened={opened}
      size="min(760px, 92vw)"
      title={title}
    >
      {run === undefined || badge === null ? null : (
        <div className={styles.head}>
          <Badge color={badge.color} size="xs" variant="light">
            {badge.label}
          </Badge>
          <Text c="dimmed" size="xs">
            {resolveRunMetaText(run)}
          </Text>
        </div>
      )}

      {run !== undefined && run.status === 'failed' && run.message !== '' ? (
        <Text className={styles.reason} size="xs">
          {run.message}
        </Text>
      ) : null}

      <RunLog loading={loading} run={run} />

      <div className={styles.footer}>
        <Button onClick={onClose} size="sm" variant="default">
          关闭
        </Button>
      </div>
    </FreeModal>
  );
};

export default ToolRunModal;
