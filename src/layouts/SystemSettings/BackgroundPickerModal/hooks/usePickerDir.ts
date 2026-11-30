/**
 * 背景选择弹窗里的目录取数：只读当前层、跑「选择本地目录」，不碰文件页的存储。
 *
 * 不复用文件页的 `useFilesDir`：那个 hook 把「上次打开的目录」写回页面存储，
 * 只是在设置里挑一张背景，不该顺手改掉文件页下次进页面落在哪一层。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { notify } from '@/utils/notify';
import { pickDirectory } from '@/utils/pick-directory';

import type { DirListing } from '@/pages/Files/types';
import { fetchFileDir } from '@/pages/Files/utils/files-api';

type UsePickerDirResult = {
  /** 当前层扫描结果；切层途中为 null */
  listing: DirListing | null;
  /** 当前层绝对路径；空串表示还没进任何目录 */
  dir: string;
  /** 正在读盘 */
  loading: boolean;
  /** 读取失败原因 */
  error: string | null;
  /** 目录选择框正在等用户选择 */
  picking: boolean;
  /** 进入指定层 */
  openDir: (next: string) => void;
  /** 调起系统目录选择框，选中后进那一层 */
  pickDir: () => void;
};

/**
 * @param enabled 弹窗是否打开：关着不读盘
 * @param initialDir 初始层（当前背景图所在的文件夹）；`null` 时由中间件回落主目录
 */
export const usePickerDir = (
  enabled: boolean,
  initialDir: string | null,
): UsePickerDirResult => {
  const [dir, setDir] = useState(initialDir ?? '');
  const [listing, setListing] = useState<DirListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false);

  /**
   * 「还在读」由结果推出来，不在 effect 里同步 setState：
   * 还没拿到列表、也还没失败，就是这一次请求还没回来。
   */
  const loading = enabled && listing === null && error === null;

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    fetchFileDir(dir === '' ? null : dir, controller.signal)
      .then((next) => {
        if (active) {
          setListing(next);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : '读取目录失败');
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [dir, enabled]);

  /** 切层：先把上一层的列表与失败清掉，下一帧由请求结果填回来 */
  const openDir = useCallback((next: string) => {
    setDir(next);
    setListing(null);
    setError(null);
  }, []);

  const pickDir = useCallback(() => {
    if (pickingRef.current) {
      return;
    }

    pickingRef.current = true;
    setPicking(true);

    pickDirectory(dir === '' ? null : dir)
      .then((next) => {
        if (next !== null) {
          openDir(next);
        }
      })
      .catch((reason: unknown) => {
        notify({
          color: 'red',
          message: reason instanceof Error ? reason.message : '选择目录失败',
        });
      })
      .finally(() => {
        pickingRef.current = false;
        setPicking(false);
      });
  }, [dir, openDir]);

  return { dir, error, listing, loading, openDir, pickDir, picking };
};
