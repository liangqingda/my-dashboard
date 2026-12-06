/**
 * 用 VSCode 打开本机路径的共用动作：文本文件点一下、文件夹瓦片上那颗按钮都走这里。
 *
 * 成功按实际应用名给提示（正式版 / Insiders），失败给原因，不让点了没反应。
 */

import { useCallback } from 'react';

import { useRunWithNotice } from '@/hooks/useRunWithNotice';
import { openInVSCode } from '@/utils/open-file';

import type { FileEntry, FolderEntry } from '../types';

/** 能交给 VSCode 的条目：文本类文件与文件夹 */
type EditorTarget = FileEntry | FolderEntry;

/** 条目形态决定中间件按文件还是文件夹校验（有 `category` 的是文件） */
const targetKindOf = (entry: EditorTarget): 'file' | 'folder' =>
  'category' in entry ? 'file' : 'folder';

/**
 * 管理「在 VSCode 中打开」与结果提示。
 *
 * @returns 打开动作：只认 VSCode，找不到应用时提示安装
 */
export const useOpenInVSCode = () => {
  const runOpen = useRunWithNotice();

  return useCallback(
    (entry: EditorTarget) => {
      runOpen(() => openInVSCode(entry.path, targetKindOf(entry)), {
        success: (app) => `已在 ${app} 中打开 ${entry.name}`,
        failure: '用 VSCode 打开失败',
      });
    },
    [runOpen],
  );
};
