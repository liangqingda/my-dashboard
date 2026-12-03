/**
 * 主导航列（AppShell.Navbar）的收起口径：宽度固定用默认值，点右边缘的按钮在展开 / 收起之间对切。
 *
 * 整个应用只有这一条主导航，收起状态不分页面，存 `app:sidebar`；
 * 宽度不再可拖，`SIDEBAR_DEFAULT_WIDTH` 同时是 AppShell 的 `navbar.width` 与展开态列宽。
 */

/** 收起状态的存储键：应用级偏好，跟着整个工作台走，不跟页面走（存 '1' / '0'） */
export const SIDEBAR_STORAGE_KEY = 'app:sidebar';

/** 固定列宽，与 AppShell `navbar.width` 同一档 */
export const SIDEBAR_DEFAULT_WIDTH = 184;

/**
 * 收起后的图标轨宽度：收起不是整条归零，而是收成一列只露图标的窄轨（Chrome 式），
 * 正文左内边距让出这一档落脚；悬停浮层展开时列宽回到默认值，正文仍只给轨宽。
 */
export const SIDEBAR_RAIL_WIDTH = 52;

/** 布局位移的进场过渡时长（ms），走 200–260ms 那一档（见 `docs/motion.md`）；收起退场更短，时长在 scss 里覆盖 */
export const LAYOUT_TRANSITION_DURATION = 240;

/**
 * 网站背景取图的档位：走缩略图接口的 512 档，不取原图。
 *
 * 原图长边最多 4096，一次解码约 60 MB，再叠一层整屏 `filter: blur(8px)` 就是整屏尺寸的
 * 合成层；背景本来就要虚化到看不出细节，512 档（约 0.7 MB）铺满全屏后观感几乎一致
 * （见 `docs/memory.md`「背景 / 壁纸按显示尺寸取图」）。
 */
export const WALLPAPER_THUMB_SIZE = 512;
