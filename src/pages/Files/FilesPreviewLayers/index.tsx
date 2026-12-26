/**
 * 页面级的预览弹层：视频、图片与 Markdown 三扇弹窗的装配与挂载。
 * 数据、开关与回调都来自页面的预览 hook，这里只负责「什么状态下挂哪一扇、怎么把删除请求转给确认层」，
 * 免得页面正文被几段几乎同形的弹窗 JSX 撑大。
 */

import { useMemo } from 'react';

import ImagePreviewModal from '@/components/modals/ImagePreviewModal';
import type {
  ImageCropRequest,
  ImageCropResult,
  ImagePreviewItem,
} from '@/components/modals/ImagePreviewModal/types';
import MarkdownPreviewModal from '@/components/modals/MarkdownPreviewModal';
import type { MarkdownPreviewDocuments } from '@/components/modals/MarkdownPreviewModal';
import { useProvidePreviewDockActions } from '@/dock/preview-actions/hooks/useProvidePreviewDockActions';
import type { PreviewDockActions } from '@/dock/preview-actions/types';
import VideoPreviewModal from '@/components/modals/VideoPreviewModal';
import type {
  VideoPreviewCaptureReceipt,
  VideoPreviewItem,
} from '@/components/modals/VideoPreviewModal/types';
import { useSectionPreviewFilter } from '@/hooks/useSectionPreviewFilter';

import { FILES_STORAGE_SCOPE } from '../constants';
import type { useMarkdownPreview } from '../hooks/useMarkdownPreview';

import styles from './index.scss';

/** 预览弹层的入参 */
export type FilesPreviewLayersProps = {
  /** 当前目录的视频条目 */
  videoItems: VideoPreviewItem[];
  /** 正在播的视频；null 表示视频弹窗关着 */
  videoActiveId: string | null;
  /** 切到某条视频 */
  onSelectVideo: (id: string) => void;
  /** 关视频弹窗 */
  onCloseVideo: () => void;
  /** 截当前帧并落盘 */
  onCaptureVideo: (
    dataUrl: string,
    dir: string,
  ) => Promise<VideoPreviewCaptureReceipt>;
  /** 选截图存放目录；取消返回 null */
  onPickDir: () => Promise<string | null>;
  /** 用外部播放器打开某条视频 */
  onOpenExternal: (id: string) => void;
  /** 设置里选定的外部播放器名称（跟设置列表走，如 IINA / TV） */
  externalApp: string;
  /** 当前目录的图片条目 */
  imageItems: ImagePreviewItem[];
  /** Markdown 内置预览：列表、当前这一篇、正文与翻篇 */
  markdown: ReturnType<typeof useMarkdownPreview>;
  /** 正在看的图片；null 表示图片弹窗关着 */
  imageActiveId: string | null;
  /** 图片预览的切换序号（删掉当前这张后顺位切换也会加一） */
  imageSwitchTick: number;
  /** 切到某张图片 */
  onSelectImage: (id: string) => void;
  /** 关图片弹窗 */
  onCloseImage: () => void;
  /** 保存图片裁剪结果（覆盖源文件 / 另存到所选目录下的「- 裁剪」目录） */
  onCropImage: (request: ImageCropRequest) => Promise<ImageCropResult>;
  /** 选图片裁剪另存父目录；取消返回 null */
  onPickCropDir: () => Promise<string | null>;
  /** 请求编辑（重命名）某个条目（按路径与名称，两扇弹窗共用页面那扇重命名弹窗） */
  onRequestEdit: (path: string, name: string) => void;
  /** 请求删除某个条目（按路径，两扇弹窗共用同一套二次确认） */
  onRequestDelete: (path: string) => void;
  /** 请求把某张图片设为桌面墙纸（只打开二次确认层，真正设置归确认层） */
  onRequestWallpaper: (id: string, name: string) => void;
  /** 请求把某张图片设为网站背景（同上，只写本站设置、不碰系统桌面） */
  onRequestSiteBackground: (id: string, name: string) => void;
  /** 删除确认开着：两扇弹窗都收掉快捷键与焦点陷阱 */
  blocked: boolean;
  /** 视频预览的切换序号（删掉当前这条后顺位切换也会加一） */
  videoSwitchTick: number;
};

const FilesPreviewLayers = ({
  blocked,
  externalApp,
  imageActiveId,
  imageItems,
  imageSwitchTick,
  markdown,
  onCaptureVideo,
  onCloseImage,
  onCloseVideo,
  onCropImage,
  onOpenExternal,
  onPickCropDir,
  onPickDir,
  onRequestDelete,
  onRequestEdit,
  onRequestSiteBackground,
  onRequestWallpaper,
  onSelectImage,
  onSelectVideo,
  videoActiveId,
  videoItems,
  videoSwitchTick,
}: FilesPreviewLayersProps) => {
  /**
   * 预览态正文筛选（按 `##` 小节 + 关键词）：文件页的文档来自磁盘、结构不固定，
   * 没有可分的节时面板只留关键词一档。
   */
  const previewFilter = useSectionPreviewFilter(markdown.markdown, {
    placeholder: '当前文档里搜',
    scope: FILES_STORAGE_SCOPE,
  });

  const actions = useMemo<PreviewDockActions>(
    () => ({
      blocked,
      image: {
        onCrop: onCropImage,
        onPickDir: onPickCropDir,
        onRequestDelete,
        onRequestEdit,
        onRequestSiteBackground,
        onRequestWallpaper,
      },
      video: {
        externalApp,
        onCapture: onCaptureVideo,
        onOpenExternal,
        onPickDir,
        onRequestDelete,
        onRequestEdit,
      },
    }),
    [
      blocked,
      externalApp,
      onCaptureVideo,
      onCropImage,
      onOpenExternal,
      onPickCropDir,
      onPickDir,
      onRequestDelete,
      onRequestEdit,
      onRequestSiteBackground,
      onRequestWallpaper,
    ],
  );

  useProvidePreviewDockActions(actions);

  /**
   * Markdown 预览的文件列表：就是页面当前目录里的这些 .md，点一条切过去（与翻篇同一条路）。
   */
  const markdownDocuments = useMemo<MarkdownPreviewDocuments | undefined>(
    () =>
      markdown.activeId === null
        ? undefined
        : {
            activeId: markdown.activeId,
            items: markdown.items.map((file) => ({
              id: file.path,
              name: file.name,
            })),
            onSelect: markdown.selectMarkdown,
          },
    [markdown.activeId, markdown.items, markdown.selectMarkdown],
  );

  return (
  /* 容器只为挂载，`display: contents` 不进布局：预览弹窗都挂在 body 里的 portal 上 */
  <div className={styles.layers}>
    <VideoPreviewModal
      activeId={videoActiveId}
      airdrop
      blocked={blocked}
      externalApp={externalApp}
      items={videoItems}
      onCapture={onCaptureVideo}
      onClose={onCloseVideo}
      onOpenExternal={onOpenExternal}
      onPickDir={onPickDir}
      onRequestDelete={onRequestDelete}
      onRequestEdit={onRequestEdit}
      onSelect={onSelectVideo}
      opened={videoActiveId !== null}
      storageScope={FILES_STORAGE_SCOPE}
      switchTick={videoSwitchTick}
    />

    <ImagePreviewModal
      activeId={imageActiveId}
      airdrop
      blocked={blocked}
      items={imageItems}
      onClose={onCloseImage}
      onCrop={onCropImage}
      onPickCropDir={onPickCropDir}
      onRequestDelete={onRequestDelete}
      onRequestEdit={onRequestEdit}
      onRequestSiteBackground={onRequestSiteBackground}
      onRequestWallpaper={onRequestWallpaper}
      onSelect={onSelectImage}
      opened={imageActiveId !== null}
      storageScope={FILES_STORAGE_SCOPE}
      switchTick={imageSwitchTick}
    />

    <MarkdownPreviewModal
      /* 正文由本机接口按路径读回，文件就在这一层：给路径就能投送；没有在预览时不给 */
      airdrop={
        markdown.activeId === null ? undefined : { path: markdown.activeId }
      }
      dockable={false}
      documents={markdownDocuments}
      filter={previewFilter}
      loading={markdown.loading}
      markdown={markdown.markdown}
      onClose={markdown.closeMarkdown}
      onNext={markdown.next}
      onPrevious={markdown.previous}
      onRefresh={markdown.refresh}
      opened={markdown.activeId !== null}
      position={markdown.position}
      storageScope={FILES_STORAGE_SCOPE}
      title={markdown.activeItem?.name ?? ''}
    />
  </div>
  );
};

export default FilesPreviewLayers;
