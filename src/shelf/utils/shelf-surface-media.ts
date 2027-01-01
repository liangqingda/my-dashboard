/**
 * 停泊那一刻，这条窗口里是不是已经有一条能立即出画的视频。
 *
 * 图标上的「已就绪」tag 只说一件事：这扇窗的解码器还活着、点回来不用再读一遍。
 * 这件事在**收起的那一刻**就能从框体里直接量出来——比让窗口里的播放器事后往宿主汇报可靠：
 * 汇报要跨组件树、要抢在槽位被换掉之前落进停泊表，任何一步错过，图标就落成冷的。
 * 所以这里读一次 DOM，作为停泊槽上 `mediaReady` 的唯一来源。
 */

import { findShelfSurface } from './shelf-motion';

/**
 * 框体里有没有已经拿到元数据的 `<video>`。
 *
 * @param id 置物架条目的 id（与框体 `data-shelf-surface` 同值）
 */
export const isShelfSurfacePlayable = (id: string): boolean => {
  const surface = findShelfSurface(id, 'shelf');

  if (surface === null) {
    return false;
  }

  return [...surface.querySelectorAll('video')].some(
    (video) => video.readyState >= HTMLMediaElement.HAVE_METADATA,
  );
};
