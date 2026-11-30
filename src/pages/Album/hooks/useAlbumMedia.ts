/**
 * 相册取数：进页面、换目录时读一次；刷新按钮显示 loading，标题栏的刷新走静默同步。
 *
 * 竞态由请求序号收口：换目录 / 连点刷新时，过期结果直接丢掉，不覆盖新结果。
 * 读的是哪个目录记在快照上，换目录后旧目录的清单不会短暂顶在新目录下面。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import type { AlbumListing, UseAlbumMediaResult } from '../types';
import { fetchAlbum } from '../utils/album-api';

/** 相册取数 hook 的入参 */
export type UseAlbumMediaOptions = {
  /** 相册目录；空串交给后端默认目录 */
  dir: string;
};

/** 最近一次取数的快照：目录、结果、错误与是否已收口 */
type AlbumSnapshot = {
  /** 这次请求读的目录 */
  dir: string;
  /** 清单；失败时为 null */
  listing: AlbumListing | null;
  /** 失败原因 */
  error: string | null;
  /** 请求是否已收口（成功或失败都算） */
  settled: boolean;
};

/**
 * 读取相册目录里的图片与视频清单。
 *
 * @param options 相册目录
 */
export const useAlbumMedia = ({
  dir,
}: UseAlbumMediaOptions): UseAlbumMediaResult => {
  const [snapshot, setSnapshot] = useState<AlbumSnapshot>({
    dir,
    error: null,
    listing: null,
    settled: false,
  });
  /** 请求序号：只有最新一次请求的结果能落进状态 */
  const requestId = useRef(0);

  const load = useCallback((): Promise<void> => {
    requestId.current += 1;
    const currentId = requestId.current;

    return fetchAlbum(dir)
      .then(
        (listing) => {
          if (requestId.current !== currentId) {
            return;
          }

          setSnapshot({ dir, error: null, listing, settled: true });
        },
        (loadError: unknown) => {
          if (requestId.current !== currentId) {
            return;
          }

          setSnapshot({
            dir,
            error: getErrorMessage(loadError, '读取相册失败'),
            listing: null,
            settled: true,
          });
        },
      )
      .catch(() => {
        /* 上面的两个回调已经收口状态，这里只兜住回调自身抛出的异常 */
      });
  }, [dir]);

  useEffect(() => {
    requestId.current += 1;
    const currentId = requestId.current;

    fetchAlbum(dir)
      .then(
        (listing) => {
          if (requestId.current !== currentId) {
            return;
          }

          setSnapshot({ dir, error: null, listing, settled: true });
        },
        (loadError: unknown) => {
          if (requestId.current !== currentId) {
            return;
          }

          setSnapshot({
            dir,
            error: getErrorMessage(loadError, '读取相册失败'),
            listing: null,
            settled: true,
          });
        },
      )
      .catch(() => {
        /* 上面的两个回调已经收口状态，这里只兜住回调自身抛出的异常 */
      });

    return () => {
      /** 卸载或换目录时把序号推走：还在路上的结果不再落状态 */
      requestId.current += 1;
    };
  }, [dir]);

  /** 显示 loading 的刷新：先回到未收口态，再重读 */
  const refresh = useCallback(() => {
    setSnapshot((current) => ({ ...current, error: null, settled: false }));
    void load();
  }, [load]);

  /** 静默同步：不闪 loading；返回的 Promise 在本次读盘收口后 resolve */
  const reload = useCallback(() => load(), [load]);

  /** 快照还属于当前目录才算数：换目录那一帧不拿旧清单顶位 */
  const current = snapshot.dir === dir ? snapshot : null;
  const loading =
    current === null || (!current.settled && current.error === null);

  return {
    error: current?.error ?? null,
    listing: current?.listing ?? null,
    loading,
    refresh,
    reload,
  };
};
