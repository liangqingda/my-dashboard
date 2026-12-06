/**
 * 在访达中打开文件夹的共用动作：网格文件夹瓦片与表格行上那颗按钮都走这里。
 *
 * 成功说一句打开了哪个文件夹，失败给原因，不让点了没反应。
 */

import { useCallback } from 'react';

import { useRunWithNotice } from '@/hooks/useRunWithNotice';
import { openFolderInFinder } from '@/utils/open-file';

import type { FolderEntry } from '../types';

/**
 * 管理「在访达中打开」与结果提示。
 *
 * @returns 打开动作：路径先经中间件校验成文件夹
 */
export const useOpenInFinder = () => {
  const runOpen = useRunWithNotice();

  return useCallback(
    (folder: FolderEntry) => {
      runOpen(() => openFolderInFinder(folder.path), {
        success: () => `已在访达中打开 ${folder.name}`,
        failure: '在访达中打开失败',
      });
    },
    [runOpen],
  );
};
