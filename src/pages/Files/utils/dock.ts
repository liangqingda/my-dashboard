/**
 * 瓦片与程序坞的对照：本页收进程序坞的媒体预览，哪几条已经在坞里。
 *
 * 程序坞条目身份是 `<kind>:<页面标识>:<路径>`（见 `@/dock/utils/dock-content`），
 * 这里只按快照取回路径——瓦片用整条路径判断，不必为每张瓦片再拼一次 id；
 * 页面标识不是本页的不算，别的页收进来的同路径条目也不认。
 */

import type { DockEntry } from '@/dock/types';

import { FILES_STORAGE_SCOPE } from '../constants';

/** 本页已在程序坞里的图片 / 视频路径集合 */
export const collectDockedMediaPaths = (
  entries: readonly DockEntry[],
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
