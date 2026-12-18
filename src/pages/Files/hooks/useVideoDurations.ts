/**
 * 目录里每部视频的时长：网格瓦片在体积旁边显示一条 `1:58:20`。
 *
 * 取值分两层：
 * - 已经问过的（页面级缓存 `peekVideoDuration`）在渲染时就能拿到，切回看过的目录不闪一下；
 * - 没问过的在列表到手后整批发给中间件（`fetchVideoDurations`），回来并进状态。
 *
 * 取不到（中间件没开、容器解不出、iCloud 占位还没落地）一律当作没有时长——
 * 瓦片不显示这一项，也不弹错：时长是锦上添花，不该把列表拖住。
 */

import { useEffect, useMemo, useState } from 'react';

import { useMounted } from '@/hooks/useMounted';

import type { FileEntry, VideoDuration } from '../types';
import { fetchVideoDurations, peekVideoDuration } from '../utils/video-api';

/** 这一层哪些视频要问时长：iCloud 占位字节还在云端，读不到，不占请求 */
export const useVideoDurations = (
  files: readonly FileEntry[],
): ReadonlyMap<string, VideoDuration> => {
  const [probed, setProbed] = useState<ReadonlyMap<string, VideoDuration>>(
    () => new Map(),
  );
  const mounted = useMounted();

  /**
   * 这一层要问的路径：先按内容拼成一份 key，再还原成数组。
   * 页面把筛选结果每次渲染都摊成新数组，直接拿数组当依赖会让 effect 每帧重跑；
   * 拼成字符串后比的是内容，重排、勾选、无关状态变化都不会再问一遍。
   */
  const videoPathsKey = JSON.stringify(
    files.flatMap((file) =>
      file.category === 'video' && !file.cloudPlaceholder ? [file.path] : [],
    ),
  );

  const videoPaths = useMemo(
    () => JSON.parse(videoPathsKey) as string[],
    [videoPathsKey],
  );

  useEffect(() => {
    if (videoPaths.length === 0) {
      return;
    }

    let cancelled = false;

    fetchVideoDurations(videoPaths).then(
      (result) => {
        if (!cancelled && mounted.current) {
          /** 结果已按这一层的路径整份给齐，换掉上一份即可，状态不随看过的目录越攒越大 */
          setProbed(result);
        }
      },
      () => {
        /** 读不到就保持现状：没有时长的那几条瓦片只是不显示这一项 */
      },
    );

    return () => {
      cancelled = true;
    };
  }, [mounted, videoPaths]);

  /** 渲染时把「这次问到的」与「页面缓存里已有的」拼起来，只留这一层的路径 */
  return useMemo(() => {
    const durations = new Map<string, VideoDuration>();

    for (const path of videoPaths) {
      durations.set(path, probed.get(path) ?? peekVideoDuration(path) ?? null);
    }

    return durations;
  }, [probed, videoPaths]);
};
