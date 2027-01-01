/**
 * 文件页的图片预览编排：当前目录里哪些文件能看、现在在看哪一张、裁剪结果落到哪。
 * 弹窗本身归 `ImagePreviewModal`，这里只把文件条目翻译成它的入参；
 * 「列表 + 选中项」的通用部分走 `usePreviewList`。
 */

import { useCallback, useMemo } from 'react';

import type {
  ImageCropRequest,
  ImageCropResult,
  ImagePreviewItem,
} from '@/components/modals/ImagePreviewModal/types';
import { useShelf } from '@/shelf/hooks/useShelf';
import { imageShelfDraft } from '@/shelf/utils/shelf-content';
import { imageContentUrl } from '@/utils/media-urls';

import { FILES_STORAGE_SCOPE } from '../constants';
import type { DirListing, FileEntry } from '../types';

import { pickCropDirPath, useImageCropSave } from './useImageCropSave';
import { usePreviewList } from './usePreviewList';

/** 图片预览 hook 的入参 */
export type UseImagePreviewOptions = {
  /**
   * 裁剪落盘后的刷新：`copy` 会在同级多出一个「- 裁剪」目录，列表要重读才看得见。
   * `replace` 不刷——列表按修改时间排，重读会让预览中的这张跳到别的位置。
   */
  onSaved?: () => Promise<void> | void;
};

/** 图片预览 hook 的返回 */
export type UseImagePreviewResult = {
  /** 弹窗条目：当前目录里的图片，顺序即翻篇与列表顺序；`src` 整份返回 */
  items: ImagePreviewItem[];
  /** 正在预览的图片路径；null 表示弹窗关闭 */
  activeId: string | null;
  /** 换过几次（计数浮标的切换序号）：翻篇 / 列表点选 / 删除后顺位切换都会加一 */
  switchTick: number;
  /** 正在预览的那一条；没在预览时为 null（弹窗 header 的操作要拿它的名字） */
  activeItem: ImagePreviewItem | null;
  /** 打开某一张图片 */
  openImage: (file: FileEntry) => void;
  /** 切到另一张（翻篇与列表点选都走它） */
  selectImage: (id: string) => void;
  /** 关闭预览 */
  closeImage: () => void;
  /** 预览中的这张图被删掉：切到下一张（没有了就关窗） */
  skipDeletedImage: (path: string) => void;
  /** 保存裁剪结果：覆盖源文件时换一个地址版本让 `<img>` 重新取图，另存时刷新目录 */
  cropImage: (request: ImageCropRequest) => Promise<ImageCropResult>;
  /** 选另存父目录（系统目录选择框，默认定位当前目录）；取消返回 null */
  pickCropDir: () => Promise<string | null>;
};

/**
 * 管理文件页的图片预览状态。
 *
 * @param listing 当前目录清单；换目录后旧图片自然不在列表里，预览随之关闭
 * @param onSaved 裁剪落盘后的目录刷新（`copy` 模式要它）
 */
export const useImagePreview = (
  listing: DirListing | null,
  { onSaved }: UseImagePreviewOptions = {},
): UseImagePreviewResult => {
  const shelf = useShelf();
  const list = usePreviewList(listing, 'image');
  /** 裁剪落盘与地址版本和架窗共用同一份动作 */
  const { cropImage: saveCrop, version } = useImageCropSave({ onSaved });
  /** 选另存目录：默认定位到当前目录；取消返回 null */
  const pickCropDir = useCallback(
    () => pickCropDirPath(listing?.path ?? null),
    [listing?.path],
  );

  /** 条目只在图片列表或地址版本变化时重算 */
  const items = useMemo(
    () =>
      list.items.map((file) => ({
        id: file.path,
        name: file.name,
        cloudPlaceholder: file.cloudPlaceholder,
        src: `${imageContentUrl(file.path)}${version > 0 ? `&v=${version}` : ''}`,
      })),
    [list.items, version],
  );

  /**
   * 打开某一张：架里已经收着这一张时交给置物架接回来，不重复开一扇。
   * 页面里这一扇本来就开着（在另一张上）时不算——换张归页面自己，否则两扇同屏。
   */
  const openImage = (file: FileEntry) => {
    if (list.activeId === null) {
      const draft = imageShelfDraft({
        activeId: file.path,
        items,
        storageScope: FILES_STORAGE_SCOPE,
        title: file.name,
      });

      if (shelf.openIfShelved(draft)) {
        return;
      }
    }

    list.open(file);
  };

  return {
    activeId: list.activeId,
    activeItem: items.find((item) => item.id === list.activeId) ?? null,
    closeImage: list.close,
    cropImage: saveCrop,
    items,
    openImage,
    pickCropDir,
    selectImage: list.select,
    skipDeletedImage: list.skipDeleted,
    switchTick: list.switchTick,
  };
};
