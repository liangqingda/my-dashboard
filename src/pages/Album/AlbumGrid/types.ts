/**
 * 相册网格的入参。
 */

import type { AlbumGroup, AlbumGroupMode, AlbumItem } from '../types';

/** 相册网格 */
export type AlbumGridProps = {
  /** 已切好的分组段 */
  groups: AlbumGroup[];
  /** 分组方式：`none` 时不画段标题 */
  groupMode: AlbumGroupMode;
  /** 已收起的分组键 */
  collapsed: ReadonlySet<string>;
  /** 切某一段的展开 / 收起 */
  onToggleGroup: (key: string) => void;
  /** 打开某一条媒体 */
  onOpen: (item: AlbumItem) => void;
  /** 瓦片宽度档位 */
  tileWidth: number;
  /** 悬浮玻璃透明度 */
  veilOpacity: number;
};
