/**
 * 图片坞窗的后备能力：页面卸载后仍按快照里的条目完成裁剪、删除、墙纸 / 网站背景与改名。
 *
 * 页面还挂载时窗口优先用 `PreviewDockActions` 的页面回调；这份 hook 只在页面不在时接管。
 * 删除 / 墙纸 / 网站背景 / 裁剪落盘不在坞窗重写：直接用文件页同一套 `useEntryDelete`、
 * `useWallpaper`、`useSiteBackground`、`useImageCropSave`，这里只补一份「快照列表」与其本地刷新。
 *
 * 改名用文件页那扇 `RenameEntryModal`，只是自己起一份：改完把窗口列表与坞里那条快照一起换到新路径。
 */

import { useCallback, useMemo, useState } from 'react';

import type { ImagePreviewItem } from '@/components/modals/ImagePreviewModal/types';
import { useDockDeletedMedia } from '@/dock/hooks/useDockDeletedMedia';
import { isAtOrUnderPath } from '@/dock/utils/dock-deletion';
import { imageContentUrl } from '@/utils/media-urls';

import { pickCropDir, useImageCropSave } from '@/pages/Files/hooks/useImageCropSave';
import { useEntryDelete } from '@/pages/Files/hooks/useEntryDelete';
import { useSiteBackground } from '@/pages/Files/hooks/useSiteBackground';
import { useWallpaper } from '@/pages/Files/hooks/useWallpaper';

import { useDockMediaRename } from './useDockMediaRename';

/** 后备能力入参 */
type Params = {
  /** 坞窗按快照路径补出来的整组图片 */
  initialItems: readonly ImagePreviewItem[];
  /** 删除最后一张后要关掉窗口 */
  onRequestClose: () => void;
  /** 当前条目，删除后要顺位切到下一张 */
  activeId: string;
  /** 切到另一张 */
  setActiveId: (id: string) => void;
  /** 切换序号：删除后顺位切换也要让计数浮标重新出现 */
  setSwitchTick: (updater: (tick: number) => number) => void;
};

/**
 * 图片坞窗自己完成的一套操作；页面不在时由窗口使用。
 *
 * @returns 带缓存版本的图片列表、五类动作与改名 / 确认弹窗状态
 */
export const useDockImageActions = ({
  activeId,
  initialItems,
  onRequestClose,
  setActiveId,
  setSwitchTick,
}: Params) => {
  const [items, setItems] = useState(() => initialItems.map((item) => ({ ...item })));
  /** 裁剪落盘与地址版本和文件页共用同一份动作 */
  const { cropImage, version } = useImageCropSave();
  /** 另存目录的默认定位：当前快照第一条所在目录 */
  const defaultDir = useMemo(() => {
    /* 列表可能是空的：空列表没有「第一条所在目录」 */
    if (items.length === 0) {
      return null;
    }

    const [first] = items;
    const slash = first.id.lastIndexOf('/');

    return slash > 0 ? first.id.slice(0, slash) : null;
  }, [items]);
  /** 选另存父目录：取消返回 null */
  const pickCropDirectory = useCallback(
    () => pickCropDir(defaultDir),
    [defaultDir],
  );

  /**
   * 把这一条从本地快照列表里去掉（删文件，或删掉包含它的整个文件夹）：
   * 删掉的正是当前这张就顺位切到下一条，列表空了才关窗。
   * 自己的删除与页面侧删除的广播都走这一份，两条路径的收尾必然一致。
   */
  const dropDeleted = (path: string) => {
    const removedIndex = items.findIndex((item) =>
      isAtOrUnderPath(item.id, path),
    );

    if (removedIndex === -1) {
      return;
    }

    const nextItems = items.filter((item) => !isAtOrUnderPath(item.id, path));

    /*
     * 最后一张删掉就关窗，列表原样留着当退场画面：先清空会白一帧，
     * 而且空列表让「默认另存目录」没得取。
     */
    if (nextItems.length === 0) {
      onRequestClose();

      return;
    }

    setItems(nextItems);

    if (isAtOrUnderPath(activeId, path)) {
      const next = nextItems[Math.min(removedIndex, nextItems.length - 1)];

      setActiveId(next.id);
      setSwitchTick((tick) => tick + 1);
    }
  };

  /** 删除确认与提示复用文件页的删除编排，只把「路径从哪份列表解析」换成快照列表 */
  const removal = useEntryDelete({
    resolveEntry: (path) => {
      const item = items.find((candidate) => candidate.id === path);

      return item ? { kind: 'file', name: item.name } : null;
    },
    reload: () => undefined,
    onDeleted: dropDeleted,
  });

  /*
   * 页面侧删除（瓦片 / 页面弹窗）不经过这份 hook，但会走到程序坞的同一份广播：
   * 订阅它，页面还挂着时这扇窗的列表也跟手变。
   */
  useDockDeletedMedia(dropDeleted);

  /** 改名：窗口列表换到新路径，坞里那条快照由 `renameMediaEntry` 一并换 */
  const rename = useDockMediaRename({
    applyRename: ({ from, name, to }) => {
      const nextItems = items.map((item) =>
        item.id === from
          ? { ...item, id: to, name, src: imageContentUrl(to) }
          : item,
      );

      setItems(nextItems);

      if (activeId === from) {
        setActiveId(to);
      }
    },
  });
  /** 墙纸确认与写入复用文件页的 `useWallpaper` */
  const wallpaper = useWallpaper();
  const { requestWallpaper } = wallpaper;

  const onRequestWallpaper = useCallback(
    (id: string, name: string) => {
      requestWallpaper({ name, path: id });
    },
    [requestWallpaper],
  );
  /** 网站背景只写本站设置，与页面那份 `useSiteBackground` 同一套确认流程 */
  const siteBackground = useSiteBackground();
  const { requestSiteBackground } = siteBackground;

  const onRequestSiteBackground = useCallback(
    (id: string, name: string) => {
      requestSiteBackground({ name, path: id });
    },
    [requestSiteBackground],
  );

  /** 覆盖源文件后让当前张重新取图；列表本身不变 */
  const displayItems = version === 0
    ? items
    : items.map((item) => ({ ...item, src: `${item.src}&v=${version}` }));

  return {
    cancelDelete: removal.cancelDelete,
    cancelRename: rename.cancelRename,
    cancelSiteBackground: siteBackground.cancel,
    cancelWallpaper: wallpaper.cancel,
    commitRename: rename.commitRename,
    confirmDelete: removal.confirmDelete,
    confirmSiteBackground: siteBackground.confirm,
    confirmWallpaper: wallpaper.confirm,
    deleteConfirmOpen: removal.deletingEntry !== null,
    deleteEntry: removal.deletingEntry,
    deleteLoading: removal.deleteLoading,
    displayItems,
    onCrop: cropImage,
    onPickDir: pickCropDirectory,
    onRequestDelete: removal.requestDelete,
    onRequestEdit: rename.onRequestEdit,
    onRequestSiteBackground,
    onRequestWallpaper,
    renameLoading: rename.renameLoading,
    renameTarget: rename.renameTarget,
    siteBackgroundConfirmOpen: siteBackground.request !== null,
    siteBackgroundRequest: siteBackground.request,
    wallpaperConfirmOpen: wallpaper.request !== null,
    wallpaperLoading: wallpaper.loading,
    wallpaperRequest: wallpaper.request,
  };
};
