/**
 * 相册的预览编排：把媒体条目翻成图片 / 视频弹窗要的入参，并记住「现在看的是哪一条」。
 *
 * 弹窗本身归 `ImagePreviewModal` / `VideoPreviewModal`；相册不接删除、裁剪、墙纸、截图这些
 * 文件页动作，列表重读后当前条目消失时直接把弹窗关掉。
 *
 * 云端资产（`local: false`）只在盘上留了低清派生图：图片能看，视频播不了，
 * 所以视频清单只收已下载原片的条目，点到云端视频改成一条提示。
 */

import { useCallback, useMemo, useState } from 'react';

import type { ImagePreviewItem } from '@/components/modals/ImagePreviewModal/types';
import type { VideoPreviewItem } from '@/components/modals/VideoPreviewModal/types';
import { notify } from '@/utils/notify';
import { fileThumbUrl, imageContentUrl, videoContentUrl } from '@/utils/media-urls';

import type { AlbumItem } from '../types';

/** 云端视频的提示文案：原片没下载，播放器拿不到能播的文件 */
const CLOUD_VIDEO_MESSAGE = '这个视频的原片还在 iCloud，先在「照片」里下载再回来播放';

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
  /** 打开某一条媒体：按类型进对应的弹窗 */
  open: (item: AlbumItem) => void;
  /** 切到某一张图片 */
  selectImage: (id: string) => void;
  /** 切到某一段视频 */
  selectVideo: (id: string) => void;
  /** 关图片弹窗 */
  closeImage: () => void;
  /** 关视频弹窗 */
  closeVideo: () => void;
};

/**
 * 管理相册的预览状态。
 *
 * @param items 当前目录的媒体清单（顺序即翻篇顺序）
 */
export const useAlbumPreview = (
  items: readonly AlbumItem[],
): UseAlbumPreviewResult => {
  const imageItems = useMemo<ImagePreviewItem[]>(
    () =>
      items
        .filter((item) => item.kind === 'image')
        .map((item) => ({
          id: item.path,
          name: item.name,
          src: imageContentUrl(item.path),
        })),
    [items],
  );
  const videoItems = useMemo<VideoPreviewItem[]>(
    () =>
      items
        .filter((item) => item.kind === 'video' && item.local)
        .map((item) => ({
          id: item.path,
          name: item.name,
          poster: fileThumbUrl(item.path),
          src: videoContentUrl(item.path),
        })),
    [items],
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
      notify({ message: CLOUD_VIDEO_MESSAGE });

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
    closeImage,
    closeVideo,
    imageItems,
    imageTick,
    open,
    selectImage,
    selectVideo,
    videoItems,
    videoTick,
  };
};
