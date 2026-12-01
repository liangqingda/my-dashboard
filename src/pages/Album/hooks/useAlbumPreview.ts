/**
 * 相册的预览编排：把媒体条目翻成图片 / 视频弹窗要的入参，并记住「现在看的是哪一条」。
 *
 * 弹窗本身归 `ImagePreviewModal` / `VideoPreviewModal`；相册不接删除、裁剪、墙纸、截图这些
 * 文件页动作，列表重读后当前条目消失时直接把弹窗关掉。
 *
 * 云端资产（`local: false`）只在盘上留了低清派生图：图片能看，视频播不了。
 * 点云端视频不直接弹「下载」，而是先记成 `prompt`，由页面开一层下载确认；
 * 下载成功后把这一条换成本机原片路径（`promoted`），再进播放器——
 * 视频弹窗的翻篇清单也只收已下载（含刚下好）的条目。
 */

import { useCallback, useMemo, useState } from 'react';

import type { ImagePreviewItem } from '@/components/modals/ImagePreviewModal/types';
import type { VideoPreviewItem } from '@/components/modals/VideoPreviewModal/types';
import { getErrorMessage } from '@/utils/error';
import { fileThumbUrl, imageContentUrl, videoContentUrl } from '@/utils/media-urls';

import type { AlbumItem } from '../types';
import { exportPhotoAsset } from '../utils/album-api';

/** 相册预览的返回 */
export type UseAlbumPreviewResult = {
  /** 图片弹窗的条目 */
  imageItems: ImagePreviewItem[];
  /** 视频弹窗的条目 */
  videoItems: VideoPreviewItem[];
  /** 正在预览的图片路径 */
  activeImageId: string | null;
  /** 正在播放的视频路径 */
  activeVideoId: string | null;
  /** 图片切换序号 */
  imageTick: number;
  /** 视频切换序号 */
  videoTick: number;
  /** 打开某一条媒体：图片直接看，视频先看本地有没有原片 */
  open: (item: AlbumItem) => void;
  /** 切到某一张图片 */
  selectImage: (id: string) => void;
  /** 切到某一段视频 */
  selectVideo: (id: string) => void;
  /** 关图片弹窗 */
  closeImage: () => void;
  /** 关视频弹窗 */
  closeVideo: () => void;
  /** 等着下载原片的云端视频；null 表示下载确认关着 */
  prompt: AlbumItem | null;
  /** 正在从 iCloud 拉原片 */
  exporting: boolean;
  /** 拉取失败原因 */
  exportError: string | null;
  /** 开始拉取并播放 */
  download: () => void;
  /** 关掉下载确认（已下好的条目保留在清单里） */
  cancelDownload: () => void;
};

/**
 * 管理相册的预览状态。
 *
 * @param items 当前目录的媒体清单（顺序即翻篇顺序）
 */
export const useAlbumPreview = (
  items: readonly AlbumItem[],
): UseAlbumPreviewResult => {
  /** 已从 iCloud 拉到本机的条目：按原派生图路径做键，覆盖成原片路径 */
  const [promoted, setPromoted] = useState<Record<string, AlbumItem>>({});
  const [prompt, setPrompt] = useState<AlbumItem | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  /** 生效清单：下好的条目用原片路径顶替，顺序与分组都不动 */
  const effective = useMemo(
    () => items.map((item) => promoted[item.path] ?? item),
    [items, promoted],
  );

  const imageItems = useMemo<ImagePreviewItem[]>(
    () =>
      effective
        .filter((item) => item.kind === 'image')
        .map((item) => ({
          id: item.path,
          name: item.name,
          src: imageContentUrl(item.path),
        })),
    [effective],
  );
  const videoItems = useMemo<VideoPreviewItem[]>(
    () =>
      effective
        .filter((item) => item.kind === 'video' && item.local)
        .map((item) => ({
          id: item.path,
          name: item.name,
          poster: fileThumbUrl(item.path),
          src: videoContentUrl(item.path),
        })),
    [effective],
  );

  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [imageTick, setImageTick] = useState(0);
  const [videoTick, setVideoTick] = useState(0);

  const open = useCallback((item: AlbumItem) => {
    if (item.kind === 'image') {
      setActiveImageId(item.path);
      setImageTick((tick) => tick + 1);

      return;
    }

    if (!item.local) {
      setExportError(null);
      setPrompt(item);

      return;
    }

    setActiveVideoId(item.path);
    setVideoTick((tick) => tick + 1);
  }, []);

  const selectImage = useCallback((id: string) => {
    setActiveImageId(id);
    setImageTick((tick) => tick + 1);
  }, []);

  const selectVideo = useCallback((id: string) => {
    setActiveVideoId(id);
    setVideoTick((tick) => tick + 1);
  }, []);

  const closeImage = useCallback(() => setActiveImageId(null), []);
  const closeVideo = useCallback(() => setActiveVideoId(null), []);

  const cancelDownload = useCallback(() => {
    setPrompt(null);
    setExportError(null);
  }, []);

  const download = useCallback(async () => {
    const target = prompt;

    if (target === null) {
      return;
    }

    if (target.id === '') {
      setExportError('这条资产没有可用的图库 ID，先在「照片」里打开它再回来试');

      return;
    }

    setExporting(true);
    setExportError(null);

    try {
      const filePath = await exportPhotoAsset(target.id);
      const local: AlbumItem = { ...target, local: true, path: filePath };

      setPromoted((previous) => ({ ...previous, [target.path]: local }));
      setPrompt(null);
      setActiveVideoId(filePath);
      setVideoTick((tick) => tick + 1);
    } catch (error) {
      setExportError(getErrorMessage(error, '从 iCloud 下载原片失败'));
    } finally {
      setExporting(false);
    }
  }, [prompt]);

  /** 列表重读后当前这一条可能已被移走 / 删掉：拿不到可渲染的条目就当弹窗关着 */
  const visibleImageId =
    activeImageId !== null &&
    imageItems.some((item) => item.id === activeImageId)
      ? activeImageId
      : null;
  const visibleVideoId =
    activeVideoId !== null &&
    videoItems.some((item) => item.id === activeVideoId)
      ? activeVideoId
      : null;

  return {
    activeImageId: visibleImageId,
    activeVideoId: visibleVideoId,
    cancelDownload,
    closeImage,
    closeVideo,
    download,
    exportError,
    exporting,
    imageItems,
    imageTick,
    open,
    prompt,
    selectImage,
    selectVideo,
    videoItems,
    videoTick,
  };
};
