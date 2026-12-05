/**
 * 图标轨的尺寸参数：轨里没有文字，图标与浮层就是这条轨的全部外观。
 */

/** 默认图标（标题没有行首 emoji 时）的边长（px）：与行首 emoji 那一档视觉高度对齐 */
export const RAIL_ICON_SIZE = 17;

/** 悬停浮层的宽度（px）：浮层里要放下父级标题和缩进的子标题，比分组的单项浮层宽一档 */
export const RAIL_FLYOUT_WIDTH = 240;

/** 浮层里子标题的起始缩进（px）：与浮层内边距同一档，深一层再叠加下面那一档 */
export const RAIL_FLYOUT_CHILD_INDENT = 8;

/** 浮层里每深一层的追加缩进（px） */
export const RAIL_FLYOUT_DEPTH_STEP = 10;
