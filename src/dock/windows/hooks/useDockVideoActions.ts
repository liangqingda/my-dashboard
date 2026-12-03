/**
 * 视频坞窗的后备能力：页面卸载后仍能截图、选目录、删除、外部打开与改名。
 *
 * 页面还在时窗口优先用页面登记的回调；这份 hook 只在页面不在时接管。
 * 截图 / 选目录 / 外部打开 / 删除都直接用文件页同一套 `useVideoCapture`、`useOpenExternal`、
 * `useEntryDelete`，这里只补一份「快照列表」与其本地刷新。
 *
 * 改名用文件页那扇 `RenameEntryModal`，只是自己起一份：改完把窗口列表与坞里那条快照一起换到新路径。
 */

import { useCallback, useMemo, useState } from 'react';

import type {
  VideoPreviewItem,
} from '@/components/modals/VideoPreviewModal/types';
import { useDockDeletedMedia } from '@/dock/hooks/useDockDeletedMedia';
import { isAtOrUnderPath } from '@/dock/utils/dock-deletion';
import { fileThumbUrl, videoContentUrl } from '@/utils/media-urls';

import { useEntryDelete } from '@/pages/Files/hooks/useEntryDelete';
import { useOpenExternal } from '@/pages/Files/hooks/useOpenExternal';
import { useVideoCapture } from '@/pages/Files/hooks/useVideoCapture';

import { useDockMediaRename } from './useDockMediaRename';

/** 后备能力入参 */
type Params = {
  /** 坞窗按快照路径补出来的整组视频 */
  initialItems: readonly VideoPreviewItem[];
  /** 外部打开用的应用名；跟页面设置或快照走 */
  externalApp?: string;
  /** 删除最后一条后要关掉窗口 */
  onRequestClose: () => void;
  /** 当前条目，删除后要顺位切到下一段 */
  activeId: string;
  /** 切到另一段 */
  setActiveId: (id: string) => void;
  /** 切换序号：删除后顺位切换也要让计数浮标重新出现 */
  setSwitchTick: (updater: (tick: number) => number) => void;
};

/**
 * 视频坞窗自己完成的一套操作；页面不在时由窗口使用。
 *
 * @returns 改完名的视频列表、五类动作与改名 / 删除确认弹窗状态
 */
export const useDockVideoActions = ({
  activeId,
  externalApp,
  initialItems,
  onRequestClose,
  setActiveId,
  setSwitchTick,
}: Params) => {
  const [items, setItems] = useState(() => initialItems.map((item) => ({ ...item })));
  /** 截图目录的默认定位：当前快照第一条所在目录 */
  const defaultDir = useMemo(() => {
    /* 列表可能是空的：空列表没有「第一条所在目录」 */
    if (items.length === 0) {
      return null;
    }

    const [first] = items;
    const slash = first.id.lastIndexOf('/');

    return slash > 0 ? first.id.slice(0, slash) : null;
  }, [items]);
  /** 截图 / 选目录和文件页共用同一份动作 */
  const { captureFrame, pickMediaDir } = useVideoCapture({ defaultDir });
  /** 外部打开和文件页共用同一份动作 */
  const openExternal = useOpenExternal();
  const onOpenExternal = useCallback(
    (id: string) => {
      openExternal(id, externalApp);
    },
    [externalApp, openExternal],
  );

  /**
   * 把这一条从本地快照列表里去掉（删文件，或删掉包含它的整个文件夹）：
   * 删掉的正是当前这条就顺位切到下一段，列表空了才关窗。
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
     * 最后一条删掉就关窗，列表原样留着当退场画面：先清空会黑一帧，
     * 而且空列表让「默认截图目录」没得取。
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
   * 订阅它，页面还挂着时这扇窗的选集也跟手变。
   */
  useDockDeletedMedia(dropDeleted);

  /** 改名：窗口列表换到新路径，坞里那条快照由 `renameMediaEntry` 一并换 */
  const rename = useDockMediaRename({
    applyRename: ({ from, name, to }) => {
      const nextItems = items.map((item) =>
        item.id === from
          ? {
              ...item,
              id: to,
              name,
              poster: fileThumbUrl(to),
              src: videoContentUrl(to),
            }
          : item,
      );

      setItems(nextItems);

      if (activeId === from) {
        setActiveId(to);
        setSwitchTick((tick) => tick + 1);
      }
    },
  });

  return {
    cancelDelete: removal.cancelDelete,
    cancelRename: rename.cancelRename,
    commitRename: rename.commitRename,
    confirmDelete: removal.confirmDelete,
    deleteConfirmOpen: removal.deletingEntry !== null,
    deleteEntry: removal.deletingEntry,
    deleteLoading: removal.deleteLoading,
    items,
    onCapture: captureFrame,
    onOpenExternal,
    onPickDir: pickMediaDir,
    onRequestDelete: removal.requestDelete,
    onRequestEdit: rename.onRequestEdit,
    renameLoading: rename.renameLoading,
    renameTarget: rename.renameTarget,
  };
};
