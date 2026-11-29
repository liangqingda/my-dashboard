/**
 * 坞窗订阅「媒体被删」：页面 / 瓦片 / 坞窗自己的删除编排最后都走到 `removeDeletedContent`，
 * 正在展开的坞窗据此把自己快照列表里的这一条去掉，不用页面状态也能跟手。
 *
 * 回调每轮渲染都是新的（它读 `items` / `activeId` 这两个当轮值），这里用 ref 取
 * 最新那份——广播发生在提交之后，要读到的是删完的列表，而不是触发那一刻的旧闭包。
 */

import { useEffect, useRef } from 'react';

import { useDockOptional } from './useDock';

export const useDockDeletedMedia = (
  onDeleted: (path: string) => void,
): void => {
  const deleted = useDockOptional()?.deletedMedia;
  const handlerRef = useRef(onDeleted);

  useEffect(() => {
    handlerRef.current = onDeleted;
  }, [onDeleted]);

  const path = deleted?.path ?? null;
  const seq = deleted?.seq;

  useEffect(() => {
    if (path === null || seq === undefined) {
      return;
    }

    handlerRef.current(path);
  }, [path, seq]);
};
