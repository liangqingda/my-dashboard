import { useCallback } from 'react';

import FilesModals from '../FilesModals';
import FilesPreviewLayers from '../FilesPreviewLayers';
import { favoriteTargetOf } from '../utils/files';

import type { FilesOverlaysProps } from './types';

import styles from './index.scss';

/**
 * 文件页的两层浮层：业务弹窗与预览层，按层级摆好（弹窗在下、预览在上）。
 *
 * 拖拽层不在这里：它的待拖拽区全屏时就是内容区左侧的一列，得跟列表一起排在内容区那一行里
 * （见 `FilesDragLayers`）；跟随指针的影像与飞行动画是 `fixed`，挂在那儿不影响排布。
 *
 * 只做摆放与拼装：状态与动作仍由页面层的 hook 持有，这里不新增任何状态；
 * 把「扁平 props 一个个传下去」收在这一层，页面正文才只剩列表本身。
 */
const FilesOverlays = ({ modals, preview }: FilesOverlaysProps) => {
  const { deleteEntry, favorites, entryActions, wallpaper, siteBackground, ...modalRest } =
    modals;
  const { image, markdown, video, videoApp, ...previewRest } = preview;
  const { requestWallpaper } = wallpaper;
  const handleRequestWallpaper = useCallback(
    (id: string, name: string) => {
      requestWallpaper({ name, path: id });
    },
    [requestWallpaper],
  );
  const { requestSiteBackground } = siteBackground;
  const handleRequestSiteBackground = useCallback(
    (id: string, name: string) => {
      requestSiteBackground({ name, path: id });
    },
    [requestSiteBackground],
  );
  /** 预览里的编辑（重命名）：只打开页面那扇重命名弹窗，文件名改完仍归页面刷新列表 */
  const { editFileEntry } = entryActions;
  const handleRequestEdit = useCallback(
    (path: string, name: string) => editFileEntry(path, name),
    [editFileEntry],
  );

  return (
    <div className={styles.layers}>
      <FilesModals
        appUninstall={modalRest.appUninstall}
        deleteState={{
          cancelDelete: deleteEntry.cancelDelete,
          confirmDelete: deleteEntry.confirmDelete,
          deleteLoading: deleteEntry.deleteLoading,
          deletingEntry: deleteEntry.deletingEntry,
        }}
        entryActions={entryActions}
        favorites={{
          entries: favorites.favorites,
          isFavorite: favorites.isFavorite,
          onMove: favorites.moveFavorite,
          onRemove: favorites.removeFavorite,
          onToggleFavorite: (path) => favorites.toggleFavorite(favoriteTargetOf(path)),
          onTogglePinned: favorites.togglePinnedFavorite,
        }}
        onCreateFolder={modalRest.onCreateFolder}
        onPickDir={modalRest.onPickDir}
        onPreviewImage={modalRest.onPreviewImage}
        onPreviewVideo={modalRest.onPreviewVideo}
        siteBackground={siteBackground}
        usageTop={modals.usageTop}
        volumeEject={modalRest.volumeEject}
        wallpaper={wallpaper}
      />

      <FilesPreviewLayers
        blocked={
          previewRest.blocked ||
          entryActions.renamingEntry !== null ||
          wallpaper.request !== null ||
          siteBackground.request !== null
        }
        externalApp={videoApp}
        imageActiveId={image.activeId}
        imageItems={image.items}
        imageSwitchTick={image.switchTick}
        markdown={markdown}
        onCaptureVideo={video.captureFrame}
        onCloseImage={image.closeImage}
        onCloseVideo={video.closeVideo}
        onCropImage={image.cropImage}
        onOpenExternal={video.openExternal}
        onPickCropDir={image.pickCropDirectory}
        onPickDir={video.pickMediaDir}
        onRequestDelete={previewRest.onRequestDelete}
        onRequestEdit={handleRequestEdit}
        onRequestSiteBackground={handleRequestSiteBackground}
        onRequestWallpaper={handleRequestWallpaper}
        onSelectImage={image.selectImage}
        onSelectVideo={video.selectVideo}
        videoActiveId={video.activeId}
        videoItems={video.items}
        videoSwitchTick={video.switchTick}
      />
    </div>
  );
};

export default FilesOverlays;
