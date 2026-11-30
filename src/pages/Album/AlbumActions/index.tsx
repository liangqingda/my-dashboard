/**
 * 相册页标题栏操作：只有一颗「设置」。
 *
 * 刷新与全屏由 `MenuContentLayout` 内置，页面不再放按钮；相册没有批量、筛选、新建这些动作。
 */

import { useState } from 'react';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';
import { pickDirectory } from '@/utils/pick-directory';

import type { AlbumActionsProps } from './types';
import SettingsPanel from './SettingsPanel';

/** 与同排图标同档的尺寸 / 线宽 */
const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

const AlbumActions = ({ settings }: AlbumActionsProps) => {
  const [opened, setOpened] = useState(false);
  const [picking, setPicking] = useState(false);

  /** 打开系统目录选择框：选中的路径直接写进设置，取消则什么都不改 */
  const handlePickDir = async (): Promise<void> => {
    setPicking(true);

    try {
      const dir = await pickDirectory(settings.dir || null);

      if (dir !== null) {
        settings.setDir(dir);
      }
    } catch (error) {
      notify({
        autoClose: false,
        color: 'red',
        message: getErrorMessage(error, '选择相册目录失败，请稍后重试'),
        title: '选择相册目录失败',
      });
    } finally {
      setPicking(false);
    }
  };

  return (
    <IconPopoverButton
      icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
      label="设置"
      maxHeight="min(72vh, 620px)"
      onChange={setOpened}
      opened={opened}
      width="min(420px, calc(100vw - 24px))"
    >
      <SettingsPanel
        dir={settings.dir}
        groupMode={settings.groupMode}
        imageFullscreen={settings.imageFullscreen}
        onGroupModeChange={settings.setGroupMode}
        onImageFullscreenChange={settings.setImageFullscreen}
        onPickDir={() => void handlePickDir()}
        onTileWidthChange={settings.setTileWidth}
        onVeilOpacityChange={settings.setVeilOpacity}
        onVideoFullscreenChange={settings.setVideoFullscreen}
        picking={picking}
        tileWidth={settings.tileWidth}
        veilOpacity={settings.veilOpacity}
        videoFullscreen={settings.videoFullscreen}
      />
    </IconPopoverButton>
  );
};

export default AlbumActions;
