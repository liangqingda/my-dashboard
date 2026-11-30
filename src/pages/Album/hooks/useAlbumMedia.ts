/**
 * 相册取数：进页面读一次「照片」图库的清单；刷新按钮显示 loading，标题栏的刷新走静默同步。
 *
 * 竞态由请求序号收口：连点刷新时，过期结果直接丢掉，不覆盖新结果。
 * 权限不足单独记一笔（`permission`）：页面据此画授权指引，而不是当成读取失败。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';

import type { AlbumListing, UseAlbumMediaResult } from '../types';
import { fetchAlbum, PhotosPermissionError } from '../utils/album-api';

/** 最近一次取数的快照：结果、错误与是否已收口 */
type AlbumSnapshot = {
  /** 清单；失败时为 null */
  listing: AlbumListing | null;
  /** 失败原因 */
  error: string | null;
  /** 失败原因是没拿到完全磁盘访问权限 */
  permission: boolean;
  /** 授权列表里要勾选的应用名 */
  permissionApp: string | null;
  /** 请求是否已收口（成功或失败都算） */
  settled: boolean;
};

/** 还没取到过任何结果 */
const IDLE_SNAPSHOT: AlbumSnapshot = {
  error: null,
  listing: null,
  permission: false,
  permissionApp: null,
  settled: false,
};

/** 把一次失败拆成「可展示原因 + 是否权限问题」 */
const describeFailure = (
  error: unknown,
): { message: string; permission: boolean; permissionApp: string | null } =>
  error instanceof PhotosPermissionError
    ? { message: error.message, permission: true, permissionApp: error.app }
    : {
        message: getErrorMessage(error, '读取照片图库失败'),
        permission: false,
        permissionApp: null,
      };

/** 读取「照片」图库里的图片与视频清单 */
export const useAlbumMedia = (): UseAlbumMediaResult => {
  const [snapshot, setSnapshot] = useState<AlbumSnapshot>(IDLE_SNAPSHOT);
  /** 请求序号：只有最新一次请求的结果能落进状态 */
  const requestId = useRef(0);

  const load = useCallback((): Promise<void> => {
    requestId.current += 1;
    const currentId = requestId.current;

    return fetchAlbum()
      .then(
        (listing) => {
          if (requestId.current !== currentId) {
            return;
          }

          setSnapshot({
            error: null,
            listing,
            permission: false,
            permissionApp: null,
            settled: true,
          });
        },
        (loadError: unknown) => {
          if (requestId.current !== currentId) {
            return;
          }

          const failure = describeFailure(loadError);

          setSnapshot({
            error: failure.message,
            listing: null,
            permission: failure.permission,
            permissionApp: failure.permissionApp,
            settled: true,
          });
        },
      )
      .catch(() => {
        /* 上面的两个回调已经收口状态，这里只兜住回调自身抛出的异常 */
      });
  }, []);

  useEffect(() => {
    requestId.current += 1;
    const currentId = requestId.current;

    fetchAlbum()
      .then(
        (listing) => {
          if (requestId.current !== currentId) {
            return;
          }

          setSnapshot({
            error: null,
            listing,
            permission: false,
            permissionApp: null,
            settled: true,
          });
        },
        (loadError: unknown) => {
          if (requestId.current !== currentId) {
            return;
          }

          const failure = describeFailure(loadError);

          setSnapshot({
            error: failure.message,
            listing: null,
            permission: failure.permission,
            permissionApp: failure.permissionApp,
            settled: true,
          });
        },
      )
      .catch(() => {
        /* 上面的两个回调已经收口状态，这里只兜住回调自身抛出的异常 */
      });

    return () => {
      /** 卸载时把序号推走：还在路上的结果不再落状态 */
      requestId.current += 1;
    };
  }, []);

  /** 显示 loading 的刷新：先回到未收口态，再重读 */
  const refresh = useCallback(() => {
    setSnapshot((current) => ({
      ...current,
      error: null,
      permission: false,
      permissionApp: null,
      settled: false,
    }));
    void load();
  }, [load]);

  /** 静默同步：不闪 loading；返回的 Promise 在本次读盘收口后 resolve */
  const reload = useCallback(() => load(), [load]);

  const loading = !snapshot.settled && snapshot.error === null;

  return {
    error: snapshot.error,
    listing: snapshot.listing,
    loading,
    permission: snapshot.permission,
    permissionApp: snapshot.permissionApp,
    refresh,
    reload,
  };
};
