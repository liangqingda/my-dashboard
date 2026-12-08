/**
 * 一条条目点下去打开什么：网格瓦片、表格行、表格名称单元格共用这一份判定。
 *
 * 三处必须同一套，否则同一条目在不同位置点出两种结果：文件夹进这一层、应用交给系统拉起、
 * 图片 / 视频 / Markdown 进对应预览、文本类文件交给 VSCode；其余文件（压缩包、PDF 这类）
 * 没有打开去处，返回 `undefined`——调用方据此决定这一行有没有整行热区与可点光标
 *（名称单元格也只剩纯文字）。
 */

import type { AppEntry, FileEntry, FilesRow } from '../types';

/** 打开动作的去处：与 `FilesTable` / `TableNameCell` 的入参同名同义 */
export type EntryOpenHandlers = {
  onOpenApp: (app: AppEntry) => void;
  onOpenFolder: (dir: string) => void;
  onOpenImage: (file: FileEntry) => void;
  onOpenInEditor: (file: FileEntry) => void;
  onOpenMarkdown: (file: FileEntry) => void;
  onOpenVideo: (file: FileEntry) => void;
};

/** 文件类条目的入参：网格只需这三类预览，表格另叠 VSCode */
type FilePreviewHandlers = Pick<
  EntryOpenHandlers,
  'onOpenImage' | 'onOpenMarkdown' | 'onOpenVideo'
>;

/**
 * 文件的内置预览去处：图片 / 视频 / Markdown 各进各的弹窗，其余分类没有预览。
 * 网格的瓦片打开走它（文本类文件在网格里另有 VSCode 那一颗按钮，不并进「打开」）。
 */
export const filePreviewAction = (
  file: FileEntry,
  handlers: FilePreviewHandlers,
): (() => void) | undefined => {
  if (file.category === 'video') {
    return () => handlers.onOpenVideo(file);
  }

  if (file.category === 'image') {
    return () => handlers.onOpenImage(file);
  }

  if (file.category === 'markdown') {
    return () => handlers.onOpenMarkdown(file);
  }

  return undefined;
};

/**
 * 文件的打开去处：预览优先，其次文本类文件的 VSCode 入口。
 * 表格没有「另起一颗 VSCode 按钮」的位置，行 / 名称点下去就落到这里。
 */
export const fileOpenAction = (
  file: FileEntry,
  handlers: Omit<EntryOpenHandlers, 'onOpenApp' | 'onOpenFolder'>,
): (() => void) | undefined =>
  filePreviewAction(file, handlers) ??
  (file.editorOpenable ? () => handlers.onOpenInEditor(file) : undefined);

/** 表格一行的打开去处；没有打开动作的条目返回 `undefined` */
export const rowOpenAction = (
  row: FilesRow,
  handlers: EntryOpenHandlers,
): (() => void) | undefined => {
  if (row.kind === 'folder') {
    return () => handlers.onOpenFolder(row.folder.path);
  }

  if (row.kind === 'app') {
    return () => handlers.onOpenApp(row.app);
  }

  return fileOpenAction(row.file, handlers);
};
