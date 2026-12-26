/**
 * 程序坞页的拼装口径：一条坞条目对到瓦片上只有三件事要看——有没有封面可摆、
 * 图取哪个文件、图源盒用哪一档。判据写在这里，页面只按顺序拼条目。
 */

import type { GridTileMediaBox } from '@/components/panels/GridTile/types';
import type { DockEntry, DockWindowKind } from '@/dock/types';
import type { MediaCoverKind, MediaCoverSlot } from '@/utils/media-cover';

/** 窗口种类 → 封面档认的媒体类型：只有视频 / 图片条目有封面可言 */
export const dockMediaKind = (kind: DockWindowKind): MediaCoverKind | null => {
  if (kind === 'video-preview') {
    return 'video';
  }

  return kind === 'image-preview' ? 'image' : null;
};

/**
 * 媒体条目的当前那一个文件：快照记的是 `activeId`（文件绝对路径），
 * 名称与取图地址都从它推导，所以瓦片的图源不必另存一份。
 */
export const dockMediaPath = (entry: DockEntry): string | null => {
  if (entry.kind !== 'video-preview' && entry.kind !== 'image-preview') {
    return null;
  }

  return entry.snapshot.activeId;
};

/**
 * 图源盒：只有播放器图标是方形图源、收成方盒，其余（缩略图 / 视频帧 / 种类图标）都铺满 16:10。
 * 文件页「摆种类图标就把盒收成小方块」那一档不跟过来——坞里条目少、名称短，
 * 图源铺满更好认（同一页里也就不再出现两种格高）。
 */
export const dockMediaBox = (
  slot: MediaCoverSlot | null,
): GridTileMediaBox => (slot === 'app-icon' ? 'square' : 'fill');
