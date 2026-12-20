/**
 * 文件页的 Markdown 内置预览：当前目录里有哪些 Markdown、现在看哪一篇、正文取到没有。
 * 弹窗本身归 `MarkdownPreviewModal`，「列表 + 选中项」的通用部分走 `usePreviewList`；
 * 这里只管按路径取正文与翻篇前后的位置。
 *
 * iCloud 占位文件由中间件先触发下载；取不到时关窗并提示，不把空正文塞进弹窗。
 */

import { useCallback, useEffect, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import type { DirListing, FileEntry } from '../types';
import { fetchMarkdown } from '../utils/markdown-api';
import {
  readMarkdownCache,
  writeMarkdownCache,
} from '../utils/markdown-cache';

import { usePreviewList } from './usePreviewList';

/** Markdown 预览 hook 的返回 */
export type UseMarkdownPreviewResult = {
  /** 当前目录里的 Markdown（按文件名顺序，与翻篇一致） */
  items: FileEntry[];
  /** 正在预览的路径；null 表示弹窗关闭 */
  activeId: string | null;
  /** 正在预览的那一篇；没在预览时为 null */
  activeItem: FileEntry | null;
  /** 正文；还在取时为占位空串（弹窗同时收到 `loading`） */
  markdown: string;
  /** 正文正在取：打开、翻篇都会经过这个状态 */
  loading: boolean;
  /** 当前位置（第几篇 / 共几篇）；没打开时为 undefined */
  position: { index: number; total: number } | undefined;
  /** 打开某一篇 Markdown */
  openMarkdown: (file: FileEntry) => void;
  /** 切到另一篇（翻篇与列表点选都走它） */
  selectMarkdown: (id: string) => void;
  /** 关闭预览 */
  closeMarkdown: () => void;
  /** 预览中的这一篇被删掉：切到下一篇（没有了就关窗） */
  skipDeletedMarkdown: (path: string) => void;
  /** 上一篇；null 表示已是第一篇 */
  previous: (() => void) | null;
  /** 下一篇；null 表示已是最后一篇 */
  next: (() => void) | null;
  /** 重新读一遍当前这一篇；失败抛错，由弹窗的刷新按钮提示 */
  refresh: () => Promise<void>;
};

/**
 * 管理文件页的 Markdown 预览状态。
 *
 * @param listing 当前目录清单；换目录后旧 Markdown 自然不在列表里，预览随之关闭
 */
export const useMarkdownPreview = (
  listing: DirListing | null,
): UseMarkdownPreviewResult => {
  const {
    activeId,
    close: closeMarkdown,
    items,
    open: openPreview,
    select: selectPreview,
    skipDeleted: skipDeletedMarkdown,
  } = usePreviewList(listing, 'markdown');

  /**
   * 取成功的正文连同它的路径：只认「这一篇」的正文，翻篇途中旧正文天然不再展示。
   * 没取到过、或正在取下一篇时是 null，`loading` 由它派生，不在 effect 里先同步清状态。
   */
  const [content, setContent] = useState<{
    id: string;
    text: string;
  } | null>(null);

  /**
   * 打开 / 切篇前先看缓存：命中就在事件里把正文填好，effect 见到这一篇已有正文就不再取数，
   * 反复打开、翻回来都不重复读盘（缓存只在这里读，effect 里不 setState）。
   */
  const fillFromCache = useCallback((id: string) => {
    const cached = readMarkdownCache(id);

    if (cached !== undefined) {
      setContent({ id, text: cached });
    }
  }, []);

  const openMarkdown = useCallback(
    (file: FileEntry) => {
      fillFromCache(file.path);
      openPreview(file);
    },
    [fillFromCache, openPreview],
  );

  const selectMarkdown = useCallback(
    (id: string) => {
      fillFromCache(id);
      selectPreview(id);
    },
    [fillFromCache, selectPreview],
  );

  useEffect(() => {
    if (activeId === null) {
      return undefined;
    }

    /* 这一篇的正文已经在（刚在打开动作里按缓存填好、或已经取回来），不再补请求 */
    if (content !== null && content.id === activeId) {
      return undefined;
    }

    const controller = new AbortController();

    void fetchMarkdown(activeId, controller.signal)
      .then((text) => {
        if (controller.signal.aborted) {
          return;
        }

        writeMarkdownCache(activeId, text);
        setContent({ id: activeId, text });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }

        notify({
          color: 'red',
          message: getErrorMessage(error, '请稍后重试'),
          title: 'Markdown 预览失败',
        });
        closeMarkdown();
      });

    return () => controller.abort();
  }, [activeId, closeMarkdown, content]);

  const refresh = useCallback(async () => {
    if (activeId === null) {
      return;
    }

    const text = await fetchMarkdown(activeId);

    writeMarkdownCache(activeId, text);
    setContent({ id: activeId, text });
  }, [activeId]);

  const activeItem =
    items.find((file) => file.path === activeId) ?? null;
  const index =
    activeId === null
      ? -1
      : items.findIndex((file) => file.path === activeId);
  const markdown =
    content !== null && content.id === activeId ? content.text : '';
  const loading =
    activeId !== null && (content === null || content.id !== activeId);

  return {
    activeId,
    activeItem,
    closeMarkdown,
    items,
    loading,
    markdown,
    next:
      index >= 0 && index < items.length - 1
        ? () => selectMarkdown(items[index + 1].path)
        : null,
    openMarkdown,
    position:
      index >= 0 ? { index: index + 1, total: items.length } : undefined,
    previous: index > 0 ? () => selectMarkdown(items[index - 1].path) : null,
    refresh,
    selectMarkdown,
    skipDeletedMarkdown,
  };
};
