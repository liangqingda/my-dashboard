/**
 * 写操作的确认窗：先列清「会发生什么」，危险语句还要把手打短语原样填一遍。
 *
 * 短语校验在服务端（`db-execute.ts`）也做一遍，这里只是让「打错字」在本地就被挡住，
 * 不把一次必然失败的请求发出去；服务端给的失败原因原样显示在下面。
 */

import { useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Text } from '@mantine/core';

import FreeInput from '@/components/fields/FreeInput';
import ConfirmModal from '@/components/modals/ConfirmModal';

import styles from './index.scss';

type ConfirmExecuteModalProps = {
  /** 是否打开 */
  opened: boolean;
  /** 标题：一句动作说明 */
  title: string;
  /** 后果说明 */
  description: ReactNode;
  /** 要手打的短语；空串表示不需要输入 */
  phrase: string;
  /** 确认按钮文案 */
  confirmLabel?: string;
  /** 请求进行中 */
  loading: boolean;
  /** 服务端失败原因 */
  error: string | null;
  /** 取消 */
  onCancel: () => void;
  /** 确认 */
  onConfirm: () => void;
};

const ConfirmExecuteModal = ({
  confirmLabel = '执行',
  description,
  error,
  loading,
  onCancel,
  onConfirm,
  opened,
  phrase,
  title,
}: ConfirmExecuteModalProps) => {
  /**
   * 已打的短语带上「属于哪一次打开」：`opened` 一翻，旧值自然作废，
   * 不用在 effect 里清（清也清不掉关闭时那一次渲染）。
   */
  const [typedState, setTypedState] = useState({ opened: false, value: '' });
  const typed = typedState.opened === opened ? typedState.value : '';

  const setTyped = (value: string) => {
    setTypedState({ opened, value });
  };

  const matched = phrase === '' || typed.trim() === phrase;

  return (
    <ConfirmModal
      confirmDisabled={!matched}
      confirmLabel={confirmLabel}
      danger
      description={description}
      loading={loading}
      onCancel={onCancel}
      onConfirm={onConfirm}
      opened={opened}
      title={title}
    >
      {phrase ? (
        <div>
          <Text c="dimmed" mb={6} size="xs">
            {`把 ${phrase} 原样填进来，确认你知道改的是哪一张表`}
          </Text>
          <FreeInput
            ariaLabel="确认短语"
            onChange={setTyped}
            placeholder={phrase}
            value={typed}
            width="100%"
          />
        </div>
      ) : null}
      {error ? (
        <Alert color="red" mt={10} title="没有执行" variant="light">
          <Text className={styles.errorText} size="sm">
            {error}
          </Text>
        </Alert>
      ) : null}
    </ConfirmModal>
  );
};

export default ConfirmExecuteModal;
