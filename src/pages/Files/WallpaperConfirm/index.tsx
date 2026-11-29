import { Text } from '@mantine/core';

import ConfirmModal from '@/components/modals/ConfirmModal';

import { describeDownloadHint } from './utils';
import type { WallpaperConfirmProps } from './types';

/**
 * 设为桌面墙纸确认：会立刻替换这台 Mac 所有桌面空间、所有屏幕的背景，
 * 不修改图片、也不删原文件；随时可以在系统设置里换回来。先问一句再动手。
 *
 * 系统墙纸的高清素材还没下到本机时（`downloadBytes` 有值）这里多说一句「要下多少」：
 * 确认后由中间件先下载再设置，下载期间整扇窗锁住、按钮转圈，所以先把体量与等待说清楚。
 */
const WallpaperConfirm = ({
  loading,
  onCancel,
  onConfirm,
  request,
}: WallpaperConfirmProps) => {
  const downloadHint = describeDownloadHint(request?.downloadBytes, loading);

  return (
    <ConfirmModal
      confirmLabel="设为墙纸"
      description={
        <>
          <Text size="sm">
            要把「
            <Text component="span" fw={600}>
              {request?.name ?? ''}
            </Text>
            」设为桌面墙纸吗？
          </Text>
          <Text c="dimmed" mt={4} size="xs">
            这台 Mac 所有桌面空间、所有屏幕的桌面背景会立刻换成这张图；图片本身不会被修改，
            之后可以在系统设置里随时换回来。
          </Text>
          {downloadHint === null ? null : (
            <Text c="yellow" mt={4} size="xs">
              {downloadHint}
            </Text>
          )}
        </>
      }
      loading={loading}
      onCancel={onCancel}
      onConfirm={onConfirm}
      opened={request !== null}
      size={400}
      title="设为桌面墙纸"
    />
  );
};

export default WallpaperConfirm;
