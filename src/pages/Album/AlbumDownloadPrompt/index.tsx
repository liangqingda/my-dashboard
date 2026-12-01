/**
 * 云端视频的下载确认：点一条没下载原片的视频时，先问一句再拉取。
 *
 * 只负责「说明 + 一个动作」：真正问「照片」App 要原片、拿到路径后开播放器归页面
 * （`useAlbumPreview` 的 `download`）。拉取可能要几十秒，所以按钮带 loading，
 * 失败原因原样显示在这里，重试就是再点一次；拉取中不让关窗，免得中途关掉又弹出播放器。
 */

import { Button, Group, Loader, Stack, Text } from '@mantine/core';

import FreeModal from '@/components/modals/FreeModal';

import type { AlbumDownloadPromptProps } from './types';

import styles from './index.scss';

const AlbumDownloadPrompt = ({
  error,
  exporting,
  itemName,
  onCancel,
  onDownload,
  opened,
}: AlbumDownloadPromptProps) => {
  const handleClose = () => {
    if (!exporting) {
      onCancel();
    }
  };

  return (
    <FreeModal onClose={handleClose} opened={opened} title="从 iCloud 下载原片">
      <Stack className={styles.body} gap="sm">
        <Text size="sm">
          {`「${itemName}」的原片还在 iCloud，没有下载到这台 Mac，播放前要先取回来。`}
        </Text>
        <Text c="dimmed" size="xs">
          视频越大等得越久；取回来的原片会缓存 24 小时，同一段视频再打开就不用等。
        </Text>

        {exporting ? (
          <Group gap="xs">
            <Loader size={16} />
            <Text size="sm">正在从 iCloud 下载原片…</Text>
          </Group>
        ) : null}

        {error !== null ? (
          <Text className={styles.error} size="sm">
            {error}
          </Text>
        ) : null}

        <Group gap="xs" justify="flex-end">
          <Button
            disabled={exporting}
            onClick={onCancel}
            size="compact-sm"
            variant="default"
          >
            取消
          </Button>
          <Button loading={exporting} onClick={onDownload} size="compact-sm">
            下载并播放
          </Button>
        </Group>
      </Stack>
    </FreeModal>
  );
};

export default AlbumDownloadPrompt;
