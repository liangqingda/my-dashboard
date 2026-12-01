/**
 * 主导航列（AppShell.Navbar）的宽度口径：拖右边缘改宽、点一下边缘在展开 / 收起之间对切。
 *
 * 手势、收起判定与键盘步长与预览弹窗的标题目录列同一套（见 `@/hooks/usePanelResize`）；
 * 这里只是应用级的那一份：整个应用只有这一条主导航，宽度不分页面，存 `app:sidebar`。
 */

import type { PanelWidthPreference } from '@/hooks/usePanelResize';

/** 宽度与收起状态的存储键：应用级偏好，跟着整个工作台走，不跟页面走 */
export const SIDEBAR_STORAGE_KEY = 'app:sidebar';

/** 没拖过 / 收起后还原用的默认宽度，与 AppShell `navbar.width` 同一档 */
export const SIDEBAR_DEFAULT_WIDTH = 184;

/** 拖拽允许的最小宽度 */
export const SIDEBAR_MIN_WIDTH = 140;

/** 拖拽允许的最大宽度 */
export const SIDEBAR_MAX_WIDTH = 480;

/** 上限还要按视口宽的比例再封顶：屏幕窄时侧栏不吃掉正文 */
export const SIDEBAR_MAX_RATIO = 0.45;

/** 松手时宽度不到这一档就认定收起（只留边缘一条窄轨） */
export const SIDEBAR_COLLAPSE_WIDTH = 72;

/**
 * 收起后正文让出来的第一条窄轨：侧栏宽度归零，但正文不能真的顶到视口左边，
 * 否则 13px 的箭头窄轨会压在第一行文字上。这一段就是窄轨自己的落脚带。
 */
export const SIDEBAR_COLLAPSED_OFFSET = 14;

/** 键盘微调（← / →）一次的步长 */
export const SIDEBAR_KEYBOARD_STEP = 16;

/** 布局位移的过渡时长（ms），走 200–260ms 那一档（见 `docs/motion.md`） */
export const LAYOUT_TRANSITION_DURATION = 220;

/**
 * 网站背景取图的档位：走缩略图接口的 512 档，不取原图。
 *
 * 原图长边最多 4096，一次解码约 60 MB，再叠一层整屏 `filter: blur(8px)` 就是整屏尺寸的
 * 合成层；背景本来就要虚化到看不出细节，512 档（约 0.7 MB）铺满全屏后观感几乎一致
 * （见 `docs/memory.md`「背景 / 壁纸按显示尺寸取图」）。
 */
export const WALLPAPER_THUMB_SIZE = 512;

/** 侧栏宽度偏好默认值：没存过时按 CSS 默认宽度、展开 */
export const DEFAULT_SIDEBAR_PREFERENCE: PanelWidthPreference = {
  collapsed: false,
  width: null,
};
