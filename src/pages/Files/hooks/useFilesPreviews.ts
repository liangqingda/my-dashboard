/**
 * 文件页的三扇预览：图片 / 视频 / Markdown 各自的列表、选中项与开合入口。
 *
 * 三扇预览的接线只在这一处——包括它们与地址栏 `note` 的同步（见 `usePreviewUrl`），
 * 页面状态编排只管把这一份结果分发给列表、弹层与删除流程。`restoring` 是地址栏恢复
 * 还没落定：页面把它并进列表加载态。
 */

import type { DirListing } from '../types';

import { useImagePreview } from './useImagePreview';
import { useMarkdownPreview } from './useMarkdownPreview';
import { usePreviewUrl } from './usePreviewUrl';
import { useVideoPreview, type UseVideoPreviewOptions } from './useVideoPreview';

/** 三扇预览的接线入参 */
export type UseFilesPreviewsOptions = {
  /** 当前目录清单；换目录后旧条目自然不在列表里，预览随之关闭 */
  listing: DirListing | null;
  /** 视频预览的调用方设置（点视频的去向与外部播放器）：由文件页设置原样传进来 */
  video: Pick<UseVideoPreviewOptions, 'videoApp' | 'videoOpenMode'>;
  /** 静默重读当前目录：图片裁剪另存后露出新目录 */
  reload: () => Promise<void>;
};

/**
 * 建好三扇预览并接到地址栏上。
 * 返回各自的完整结果：页面按需取 `activeId` / `openXxx` / `closeXxx`，不在这里二次裁剪。
 */
export const useFilesPreviews = ({
  listing,
  video,
  reload,
}: UseFilesPreviewsOptions) => {
  const videoPreview = useVideoPreview(listing, video);
  const imagePreview = useImagePreview(listing, { onSaved: reload });
  const markdownPreview = useMarkdownPreview(listing);

  const restoring = usePreviewUrl(listing, {
    image: imagePreview,
    markdown: markdownPreview,
    video: videoPreview,
  });

  return { imagePreview, markdownPreview, videoPreview, restoring };
};
