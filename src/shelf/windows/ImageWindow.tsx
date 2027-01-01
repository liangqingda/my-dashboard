/**
 * 置物架里的图片预览窗：快照只带这一组图的路径，名称与取图地址在窗口里按路径补，
 * 恢复后仍可翻篇、看计数、切全屏。
 *
 * 页面还挂着时优先用页面登记的 `PreviewShelfActions`，保留页面对删除 / 重命名 / 墙纸的真实状态；
 * 页面不在时由窗口自己的后备能力接管裁剪、删除、墙纸 / 网站背景，header 不会因为换页少这几颗按钮。
 * 重命名要页面那扇弹窗，页面不在时这颗按钮跟着不出现（与删除同一套能力桥）。
 * 当前张与切换序号是本窗口自己的状态，切图不会改快照。
 */

import { useMemo, useState } from 'react';

import ImagePreviewModal from '@/components/modals/ImagePreviewModal';
import { usePreviewShelfActions } from '@/shelf/preview-actions/hooks/usePreviewShelfActions';

import DeleteEntryConfirm from '@/pages/Files/DeleteEntryConfirm';
import SiteBackgroundConfirm from '@/pages/Files/SiteBackgroundConfirm';
import WallpaperConfirm from '@/pages/Files/WallpaperConfirm';

import type { ShelfEntry, ShelfWindowProps } from '../types';
import { toShelfImageItems } from '../utils/shelf-media';

import { useShelfImageActions } from './hooks/useShelfImageActions';

/** 收窄到图片条目：kind 判别后快照才是这一份 */
type ImageEntry = Extract<ShelfEntry, { kind: 'image-preview' }>;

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
    () => toShelfImageItems(snapshotItems),
    [snapshotItems],
  );
  const [activeId, setActiveId] = useState(initialId);
  const [switchTick, setSwitchTick] = useState(0);
  const shelfActions = usePreviewShelfActions();
  const pageActions = shelfActions?.image;
  const fallback = useShelfImageActions({
    activeId,
    initialItems,
    onRequestClose,
    setActiveId,
    setSwitchTick,
  });
  const blocked =
    shelfActions?.blocked === true ||
    fallback.deleteConfirmOpen ||
    fallback.siteBackgroundConfirmOpen ||
    fallback.wallpaperConfirmOpen;

  return (
    <>
      <ImagePreviewModal
        activeId={activeId}
        airdrop
        blocked={blocked}
        items={fallback.displayItems}
        onClose={onRequestClose}
        onCrop={pageActions?.onCrop ?? fallback.onCrop}
        onPickCropDir={pageActions?.onPickDir ?? fallback.onPickDir}
        onRequestDelete={pageActions?.onRequestDelete ?? fallback.onRequestDelete}
        onRequestEdit={pageActions?.onRequestEdit}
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
        shelfId={entry.id}
        shelfOrigin="shelf"
        storageScope={storageScope}
        switchTick={switchTick}
      />
      <DeleteEntryConfirm
        entry={fallback.deleteEntry}
        loading={fallback.deleteLoading}
        onCancel={fallback.cancelDelete}
        onConfirm={() => void fallback.confirmDelete()}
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

const ImageWindow = ({ entry, onRequestClose }: ShelfWindowProps) =>
  entry.kind === 'image-preview' ? (
    <ImageWindowBody entry={entry} onRequestClose={onRequestClose} />
  ) : null;

export default ImageWindow;
