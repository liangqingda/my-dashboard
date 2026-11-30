import { Text } from '@mantine/core';

import ConfirmModal from '@/components/modals/ConfirmModal';

import type { SiteBackgroundConfirmProps } from './types';

/**
 * 设为网站背景确认：整站（顶栏、侧栏与内容区）的背景会一起换掉，
 * 只影响这台机器的仪表盘、不动系统桌面；随时可以在系统设置里换回来。先问一句再动手。
 */

const SiteBackgroundConfirm = ({
  onCancel,
  onConfirm,
  request,
}: SiteBackgroundConfirmProps) => (
  <ConfirmModal
    confirmLabel="设为背景"
    description={
      <>
        <Text size="sm">
          要把「
          <Text component="span" fw={600}>
            {request?.name ?? ''}
          </Text>
          」设为网站背景吗？
        </Text>
        <Text c="dimmed" mt={4} size="xs">
          顶栏、侧栏与内容区的背景会一起换成这张图，只在暗色主题下生效（切到亮色时
          回默认底色），不会替换系统桌面；之后可以在顶栏的系统设置里换掉或恢复默认。
        </Text>
      </>
    }
    onCancel={onCancel}
    onConfirm={onConfirm}
    opened={request !== null}
    size={400}
    title="设为网站背景"
  />
);

export default SiteBackgroundConfirm;
