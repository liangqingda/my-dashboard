/**
 * 程序坞里的图片预览窗：快照只带这一组图的路径，名称与取图地址在窗口里按路径补，
 * 恢复后仍可翻篇、看计数、切全屏。
 *
 * 页面还挂着时优先用页面登记的 `PreviewDockActions`，保留页面对删除 / 重命名 / 墙纸的真实状态；
 * 页面不在时由窗口自己的后备能力接管裁剪、删除、改名、墙纸 / 网站背景，header 不会因为换页少这几颗按钮。
 * 改名用文件页那扇 `RenameEntryModal`，只是窗口自己起一份：改完列表与坞里那条快照一起换到新路径。
 * 当前张与切换序号是本窗口自己的状态，切图不会改快照。
 */

import { useMemo, useState } from 'react';

import ImagePreviewModal from '@/components/modals/ImagePreviewModal';
import { usePreviewDockActions } from '@/components/modals/PreviewDockActions/hooks/usePreviewDockActions';

import DeleteEntryConfirm from '@/pages/Files/DeleteEntryConfirm';
import RenameEntryModal from '@/pages/Files/RenameEntryModal';
import SiteBackgroundConfirm from '@/pages/Files/SiteBackgroundConfirm';
import WallpaperConfirm from '@/pages/Files/WallpaperConfirm';

import type { DockEntry, DockWindowProps } from '../types';
import { toDockImageItems } from '../utils/dock-media';

import { useDockImageActions } from './hooks/useDockImageActions';

/** 收窄到图片条目：kind 判别后快照才是这一份 */
type ImageEntry = Extract<DockEntry, { kind: 'image-preview' }>;

const ImageWindowBody = ({
  entry,
  onRequestClose,
}: {
  entry: ImageEntry;
  onRequestClose: () => void;
}) => {
  const {
    activeId: initialId,
    items: snapshotItems,
    storageScope,
  } = entry.snapshot;

  /* 快照自带媒体项，首帧即就位：开窗动画不等取数 */

  const initialItems = useMemo(
    () => toDockImageItems(snapshotItems),
    [snapshotItems],
  );
  const [activeId, setActiveId] = useState(initialId);
  const [switchTick, setSwitchTick] = useState(0);
  const dockActions = usePreviewDockActions();
  const pageActions = dockActions?.image;
  const fallback = useDockImageActions({
    activeId,
    initialItems,
    onRequestClose,
    setActiveId,
    setSwitchTick,
  });
  const blocked =
    dockActions?.blocked === true ||
    fallback.deleteConfirmOpen ||
    fallback.renameTarget !== null ||
    fallback.siteBackgroundConfirmOpen ||
    fallback.wallpaperConfirmOpen;

  return (
    <>
      <ImagePreviewModal
        activeId={activeId}
        blocked={blocked}
        dockId={entry.id}
        dockOrigin="dock"
        items={fallback.displayItems}
        onClose={onRequestClose}
        onCrop={pageActions?.onCrop ?? fallback.onCrop}
        onPickCropDir={pageActions?.onPickDir ?? fallback.onPickDir}
        onRequestDelete={pageActions?.onRequestDelete ?? fallback.onRequestDelete}
        onRequestEdit={pageActions?.onRequestEdit ?? fallback.onRequestEdit}
        onRequestSiteBackground={
          pageActions?.onRequestSiteBackground ?? fallback.onRequestSiteBackground
        }
        onRequestWallpaper={
          pageActions?.onRequestWallpaper ?? fallback.onRequestWallpaper
        }
        onSelect={(id) => {
          setActiveId(id);
          setSwitchTick((tick) => tick + 1);
        }}
        opened
        storageScope={storageScope}
        switchTick={switchTick}
      />
      <DeleteEntryConfirm
        entry={fallback.deleteEntry}
        loading={fallback.deleteLoading}
        onCancel={fallback.cancelDelete}
        onConfirm={() => void fallback.confirmDelete()}
      />
      <RenameEntryModal
        entry={fallback.renameTarget}
        loading={fallback.renameLoading}
        onCancel={fallback.cancelRename}
        onCommit={fallback.commitRename}
      />
      <SiteBackgroundConfirm
        onCancel={fallback.cancelSiteBackground}
        onConfirm={fallback.confirmSiteBackground}
        request={fallback.siteBackgroundRequest}
      />
      <WallpaperConfirm
        loading={fallback.wallpaperLoading}
        onCancel={fallback.cancelWallpaper}
        onConfirm={() => void fallback.confirmWallpaper()}
        request={fallback.wallpaperRequest}
      />
    </>
  );
};

const ImageWindow = ({ entry, onRequestClose }: DockWindowProps) =>
  entry.kind === 'image-preview' ? (
    <ImageWindowBody entry={entry} onRequestClose={onRequestClose} />
  ) : null;

export default ImageWindow;
