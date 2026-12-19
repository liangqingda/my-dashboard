/**
 * 瓦片操作条的入参：条本身只锁「底片长什么样、裸排长什么样」，
 * 贴哪一角由调用方在自己的 scss 里给（定位归操作组，与 `GridTile` 的口径一致）。
 */

import type { ReactNode } from 'react';

/** 瓦片操作条的入参 */
export type TileActionBarProps = {
  /** 这一组按钮 */
  children: ReactNode;
  /**
   * 裸排（表格行内的操作列）：去掉底片、描边、阴影、圆角、折行与 hover 显隐，
   * 只留组内间距，按钮常态可见——底片只服务明暗不可控的缩略图，表格行内不需要。
   */
  bare?: boolean;
  /** 附加 class：补这一组贴哪一角（`top` / `left` / `right` 内缩），不改底片 */
  className?: string;
};
