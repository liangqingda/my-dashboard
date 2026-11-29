/**
 * 用 VSCode 打开文本文件的共用动作：列表里点这类文件就走这里。
 *
 * 成功按实际应用名给提示（正式版 / Insiders），失败给原因，不让点了没反应。
 */

import { useCallback } from 'react';
import { notifications } from '@mantine/notifications';

import { useMounted } from '@/hooks/useMounted';
import { getErrorMessage } from '@/utils/error';
import { openFileInVSCode } from '@/utils/open-file';

import type { FileEntry } from '../types';

/**
 * 管理「在 VSCode 中打开」与结果提示。
 *
 * @returns 打开动作：只认 VSCode，找不到应用时提示安装
 */
export const useOpenInVSCode = () => {
  const mounted = useMounted();

  return useCallback(
    (file: FileEntry) => {
      void openFileInVSCode(file.path)
        .then((app) => {
          if (!mounted.current) {
            return;
          }

          notifications.show({
            message: `已在 ${app} 中打开 ${file.name}`,
          });
        })
        .catch((error: unknown) => {
          if (!mounted.current) {
            return;
          }

          notifications.show({
            color: 'red',
            message: getErrorMessage(error, '用 VSCode 打开失败'),
          });
        });
    },
    [mounted],
  );
};
