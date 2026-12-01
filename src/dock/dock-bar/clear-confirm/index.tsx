/**
 * 清空程序坞前的二次确认：一次清掉坞里全部条目（含停着的视频实例与正开着的那扇窗）。
 * 文案只交代会失去什么、内容本身不动；真正清空的动作仍在 Provider 的 `clear` 里，
 * 这一层只管「先说一句」与两个出口。
 */

import { Text } from '@mantine/core';

import ConfirmModal from '@/components/modals/ConfirmModal';

import type { ClearConfirmProps } from './types';

const ClearConfirm = ({
  count,
  onCancel,
  onConfirm,
  opened,
}: ClearConfirmProps) => (
  <ConfirmModal
    confirmLabel="清空"
    danger
    description={
      <>
        <Text size="sm">
          {`程序坞里的 ${count} 个条目会一起移除，停着的视频实例一并释放。`}
        </Text>
        <Text c="dimmed" mt={4} size="xs">
          若有窗口正开着，也会先关掉；内容本身不动，之后可以重新收进程序坞。
        </Text>
      </>
    }
    onCancel={onCancel}
    onConfirm={onConfirm}
    opened={opened}
    size={380}
    title="清空程序坞？"
  />
);

export default ClearConfirm;
