/**
 * 控制栏下层右侧的操作组：选集（点击弹层）→ 截图 → 外部打开 → 隔空投送 → 设置 → 网页全屏，
 * 顺序固定在这里；
 * 按钮外观与弹窗其余图标同一档。编辑与删除不在这一组——它们和整屏全屏一样排进 header，
 * 与外壳固定操作同一行（见 `VideoPreviewModal/README.md` 的「它锁了什么」）。
 *
 * 设置面板的取值与改法仍由弹窗持有（`useVideoSettings`），这里只把它们转给设置面板、
 * 把入口按钮排进这一组。
 */

import { IconCamera, IconExternalLink } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import ViewportFullscreenIcon from '@/components/file-preview/FreeVideo/PlayerIcons/ViewportFullscreenIcon';

import VideoEpisodeMenu from '../VideoEpisodeMenu';
import VideoSettingsPopover from '../VideoSettingsPopover';

import type { VideoFooterActionsProps } from './types';

/** 与控制栏其它图标同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

const VideoFooterActions = ({
  activeId,
  captureDisabled = false,
  capturing,
  shelfWindow,
  episodeOpen,
  externalApp,
  items,
  onCapture,
  onEpisodeChangeOpened,
  onOpenExternal,
  onPickDir,
  onSelect,
  onSettingsChangeOpened,
  onToggleViewportFullscreen,
  popoverZIndex,
  settings,
  settingsOpen,
  settingsSetters,
  tipDark = false,
  viewportFullscreen,
}: VideoFooterActionsProps) => {
  const appName = externalApp?.trim();
  const externalLabel =
    appName === undefined || appName.length === 0
      ? '用外部播放器打开'
      : `用外部播放器打开（${appName}）`;

  return (
    <>
      <VideoEpisodeMenu
        activeId={activeId}
        items={items}
        onChangeOpened={onEpisodeChangeOpened}
        onSelect={onSelect}
        opened={episodeOpen}
        tipDark={tipDark}
        zIndex={popoverZIndex}
      />

      {onCapture ? (
        <FreeIconAction
          disabled={captureDisabled}
          label="截图当前画面（存到设置的目录）"
          loading={capturing}
          onClick={onCapture}
          tipDark={tipDark}
        >
          <IconCamera size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
      ) : null}

      {onOpenExternal ? (
        <FreeIconAction
          label={externalLabel}
          onClick={onOpenExternal}
          tipDark={tipDark}
        >
          <IconExternalLink size={ICON_SIZE} stroke={ICON_STROKE} />
        </FreeIconAction>
      ) : null}

      <VideoSettingsPopover
        arrowMode={settings.arrowMode}
        captureCardScale={settings.captureCardScale}
        captureDir={settings.captureDir}
        capturePreview={settings.capturePreview}
        captureToShelf={settings.captureToShelf}
        hoverPreview={settings.hoverPreview}
        onArrowModeChange={settingsSetters.setArrowMode}
        onCaptureCardScaleChange={settingsSetters.setCaptureCardScale}
        onCaptureDirChange={settingsSetters.setCaptureDir}
        onCapturePreviewChange={settingsSetters.setCapturePreview}
        onCaptureToShelfChange={settingsSetters.setCaptureToShelf}
        onChangeOpened={onSettingsChangeOpened}
        onHoverPreviewChange={settingsSetters.setHoverPreview}
        onPickDir={onPickDir}
        onPreviewScaleChange={settingsSetters.setPreviewScale}
        onSeekStepChange={settingsSetters.setSeekStep}
        onSpaceModeChange={settingsSetters.setSpaceMode}
        opened={settingsOpen}
        previewScale={settings.previewScale}
        seekStep={settings.seekStep}
        shelfWindow={shelfWindow}
        spaceMode={settings.spaceMode}
        tipDark={tipDark}
        zIndex={popoverZIndex}
      />

      <FreeIconAction
        label={viewportFullscreen ? '退出网页全屏' : '网页全屏'}
        onClick={onToggleViewportFullscreen}
        tipDark={tipDark}
      >
        <ViewportFullscreenIcon
          active={viewportFullscreen}
          size={ICON_SIZE}
          stroke={ICON_STROKE}
        />
      </FreeIconAction>
    </>
  );
};

export default VideoFooterActions;
