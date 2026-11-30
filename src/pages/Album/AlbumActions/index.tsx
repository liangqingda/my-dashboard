/**
 * 相册页标题栏操作：只有一颗「设置」。
 *
 * 刷新与全屏由 `MenuContentLayout` 内置，页面不再放按钮；相册没有批量、筛选、新建这些动作，
 * 数据源固定为「照片」图库，不提供换目录的操作。
 */

import { useState } from 'react';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';

import type { AlbumActionsProps } from './types';
import SettingsPanel from './SettingsPanel';

/** 与同排图标同档的尺寸 / 线宽 */
const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

const AlbumActions = ({ settings }: AlbumActionsProps) => {
  const [opened, setOpened] = useState(false);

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
        groupMode={settings.groupMode}
        imageFullscreen={settings.imageFullscreen}
        onGroupModeChange={settings.setGroupMode}
        onImageFullscreenChange={settings.setImageFullscreen}
        onTileWidthChange={settings.setTileWidth}
        onVeilOpacityChange={settings.setVeilOpacity}
        onVideoFullscreenChange={settings.setVideoFullscreen}
        tileWidth={settings.tileWidth}
        veilOpacity={settings.veilOpacity}
        videoFullscreen={settings.videoFullscreen}
      />
    </IconPopoverButton>
  );
};

export default AlbumActions;
