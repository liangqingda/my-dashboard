/**
 * 文件页预览与地址栏 query 的同步。
 *
 * 图片 / 视频 / Markdown 三扇预览共用一条 `note` 参数（同一时刻只会开一扇），值是文件的绝对路径：
 * 刷新、复制链接、新标签页回来都能原地打开同一份预览。打开 / 翻篇 / 关闭都回写，
 * 开合只 `replace` 不压历史栈（与笔记页的弹窗同一套口径）。
 */

import { useCallback, useMemo } from 'react';

import { useRestoreActiveRecord } from '@/hooks/useRestoreActiveRecord';
import {
  useActiveRecordInitial,
  useActiveRecordSync,
} from '@/hooks/useActiveRecordUrl';

import { PREVIEW_QUERY_PARAM } from '../constants';
import type { DirListing, FileCategory, FileEntry } from '../types';

import type { UseImagePreviewResult } from './useImagePreview';
import type { UseMarkdownPreviewResult } from './useMarkdownPreview';
import type { UseVideoPreviewResult } from './useVideoPreview';

/** 文件页三扇预览：地址栏恢复时按文件分类找到对应的那一扇 */
export type FilesPreviews = {
  /** 图片预览 */
  image: UseImagePreviewResult;
  /** 视频预览 */
  video: UseVideoPreviewResult;
  /** Markdown 内置预览 */
  markdown: UseMarkdownPreviewResult;
};

/** 一扇预览的接线：认哪个分类、现在开着哪一条、从哪个入口打开 */
type PreviewSource = {
  /** 这扇预览认的文件分类 */
  category: FileCategory;
  /** 正在预览的路径；null 表示这扇关着 */
  activeId: string | null;
  /** 打开某一条：与用户点瓦片同一个入口，恢复时不另写分支 */
  open: (file: FileEntry) => void;
};

/** 目录还没读到时给恢复逻辑的空清单：同一份常量，别每次渲染都新造一个数组 */
const NO_FILES: readonly FileEntry[] = [];

/** 从一条文件上取定位键：与地址栏 `note` 同一套拼法 */
const filePath = (file: FileEntry): string => file.path;

/**
 * 把三扇预览接到地址栏上，返回「恢复还没落定」。
 * `restoring` 由页面并进列表加载态：恢复那一帧弹窗与列表同时到，不先铺列表再弹窗。
 */
export const usePreviewUrl = (
  listing: DirListing | null,
  previews: FilesPreviews,
): boolean => {
  /** 挂载时地址栏带回的文件路径：只读这一次，之后由预览自己维护 */
  const initialPath = useActiveRecordInitial(PREVIEW_QUERY_PARAM);

  const { image, markdown, video } = previews;
  /** 三扇预览的接线：只在各自开着的那一条或打开入口换了时重建，恢复逻辑不跟着每次渲染重跑 */
  const sources = useMemo<PreviewSource[]>(
    () => [
      { activeId: image.activeId, category: 'image', open: image.openImage },
      { activeId: video.activeId, category: 'video', open: video.openVideo },
      {
        activeId: markdown.activeId,
        category: 'markdown',
        open: markdown.openMarkdown,
      },
    ],
    [
      image.activeId,
      image.openImage,
      markdown.activeId,
      markdown.openMarkdown,
      video.activeId,
      video.openVideo,
    ],
  );

  /** 恢复时按文件的分类找到对应的那一扇，走它自己的打开入口 */
  const openPreview = useCallback(
    (file: FileEntry) => {
      const source = sources.find((item) => item.category === file.category);

      if (source !== undefined) {
        source.open(file);
      }
    },
    [sources],
  );

  const restoring = useRestoreActiveRecord({
    initialKey: initialPath,
    items: listing?.files ?? NO_FILES,
    itemKey: filePath,
    open: openPreview,
    ready: listing !== null,
  });

  /*
   * 同一时刻只会开一扇：谁开着就写谁，三扇都关着摘掉参数。
   * 恢复没落定前保持地址栏原值——否则挂载瞬间会把待恢复的 `note` 摘掉再写回。
   */
  useActiveRecordSync(
    restoring ? initialPath : sources.find((item) => item.activeId !== null)?.activeId ?? null,
    PREVIEW_QUERY_PARAM,
  );

  return restoring;
};
