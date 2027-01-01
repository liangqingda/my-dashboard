/**
 * 瓦片与置物架的对照：本页收进置物架的媒体预览，哪几条已经在架里。
 *
 * 置物架条目身份是 `<kind>:<页面标识>:<路径>`（见 `@/shelf/utils/shelf-content`），
 * 这里只按快照取回路径——瓦片用整条路径判断，不必为每张瓦片再拼一次 id；
 * 页面标识不是本页的不算，别的页收进来的同路径条目也不认。
 */

import type { ShelfEntry } from '@/shelf/types';

import { FILES_STORAGE_SCOPE } from '../constants';

/** 本页已在置物架里的图片 / 视频路径集合 */
export const collectShelvedMediaPaths = (
  entries: readonly ShelfEntry[],
): ReadonlySet<string> => {
  const paths = new Set<string>();

  for (const entry of entries) {
    if (entry.kind !== 'image-preview' && entry.kind !== 'video-preview') {
      continue;
    }

    if (entry.snapshot.storageScope === FILES_STORAGE_SCOPE) {
      paths.add(entry.snapshot.activeId);
    }
  }

  return paths;
};
