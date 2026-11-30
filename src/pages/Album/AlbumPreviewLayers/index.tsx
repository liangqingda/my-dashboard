/**
 * 相册的预览弹层：图片与视频两扇弹窗都在这里挂，页面正文不掺弹窗 JSX。
 *
 * 只接「列表 + 当前一条 + 开关」，不接文件页的删除、裁剪、截图、墙纸这些动作——
 * 相册是只读浏览。
 */

import ImagePreviewModal from '@/components/modals/ImagePreviewModal';
import VideoPreviewModal from '@/components/modals/VideoPreviewModal';

import { ALBUM_STORAGE_SCOPE } from '../constants';

import type { AlbumPreviewLayersProps } from './types';

const AlbumPreviewLayers = ({
  activeImageId,
  activeVideoId,
  closeImage,
  closeVideo,
  imageFullscreen,
  imageItems,
  imageTick,
  selectImage,
  selectVideo,
  videoFullscreen,
  videoItems,
  videoTick,
}: AlbumPreviewLayersProps) => (
  <>
    <ImagePreviewModal
      activeId={activeImageId}
      defaultFullscreen={imageFullscreen}
      items={imageItems}
      onClose={closeImage}
      onSelect={selectImage}
      opened={activeImageId !== null}
      storageScope={ALBUM_STORAGE_SCOPE}
      switchTick={imageTick}
    />
    <VideoPreviewModal
      activeId={activeVideoId}
      defaultFullscreen={videoFullscreen}
      items={videoItems}
      onClose={closeVideo}
      onSelect={selectVideo}
      opened={activeVideoId !== null}
      storageScope={ALBUM_STORAGE_SCOPE}
      switchTick={videoTick}
    />
  </>
);

export default AlbumPreviewLayers;
