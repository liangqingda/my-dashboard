/**
 * 相册预览弹层的入参。
 */

import type { ImagePreviewItem } from '@/components/modals/ImagePreviewModal/types';
import type { VideoPreviewItem } from '@/components/modals/VideoPreviewModal/types';

/** 相册预览弹层 */
export type AlbumPreviewLayersProps = {
  /** 图片弹窗的条目 */
  imageItems: ImagePreviewItem[];
  /** 视频弹窗的条目 */
  videoItems: VideoPreviewItem[];
  /** 当前图片；null 表示图片弹窗关着 */
  activeImageId: string | null;
  /** 当前视频；null 表示视频弹窗关着 */
  activeVideoId: string | null;
  /** 图片切换序号 */
  imageTick: number;
  /** 视频切换序号 */
  videoTick: number;
  /** 图片预览是否默认整屏 */
  imageFullscreen: boolean;
  /** 视频预览是否默认整屏 */
  videoFullscreen: boolean;
  /** 切图片 */
  selectImage: (id: string) => void;
  /** 切视频 */
  selectVideo: (id: string) => void;
  /** 关图片弹窗 */
  closeImage: () => void;
  /** 关视频弹窗 */
  closeVideo: () => void;
};
