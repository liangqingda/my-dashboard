/**
 * 弹窗外壳的常量。
 */

import {
  SHELF_ARROW_GAP,
  SHELF_ARROW_HEIGHT,
  SHELF_BAR_TOP,
} from '@/shelf/constants';

/** 复制快捷键成功提示的固定 id：连按不叠一屏（失败那条与复制按钮共用同一个 id） */
export const COPY_SUCCESS_NOTICE_ID = 'free-modal-copy-success';

/** 浮层 header 的自动隐藏时长（毫秒）：鼠标静止多久收起，与播放器控制栏同一个节奏 */
export const HEADER_HIDE_DELAY = 1000;

/**
 * 浮层 header 从收起到落位的时长（毫秒）：与 `index.scss` 里 `.headerOverlay` 的
 * opacity / transform 过渡同一档（160ms），另留一帧余量。
 * 键盘唤出时弹层要等它落位再开——收起态的 header 整条上移，按那个位置算出来的弹层会浮高一整条。
 */
export const HEADER_REVEAL_DURATION = 180;

/** 打开：从打开点长大的时长（毫秒）；与置物架窗口同一个节奏 */
export const MODAL_ENTER_DURATION = 380;

/** 关闭：缩回打开点的时长（毫秒）；比展开快一档，收起不拖泥带水 */
export const MODAL_EXIT_DURATION = 220;

/** 没有打开点（程序化打开 / 来源已过期）时的淡入淡出时长（毫秒） */
export const MODAL_FADE_DURATION = 160;

/**
 * 起点最小缩放：阅读窗从 32px 的按钮缩起，纯按几何算是 0.03，
 * 视觉上会小到看不出形状；留一个下限，仍然明显是「从那儿长出来」。
 */
export const MODAL_MIN_ORIGIN_SCALE = 0.06;

/** 框体的 DOM 标记：开合动画按它找根节点，与置物架的 `data-shelf-surface` 分开 */
export const MODAL_SURFACE_ATTRIBUTE = 'data-motion-surface';

/** 框体选择器：Mantine 把内容框渲染成 `<section role="dialog">` */
export const MODAL_SURFACE_SELECTOR = 'section[role="dialog"]';

/** 遮罩选择器：Mantine Overlay 的静态类名片段 */
export const MODAL_OVERLAY_SELECTOR = '[class*="mantine-Overlay-root"]';

/**
 * 非全屏「铺满」档（默认）的贴边留白：上、左、右都是 0，框体直接顶到视口边。
 * 这一档不留边，所以不用给描边留位置；三条描边与四角圆角一起收掉，只留底边那条线。
 * 只在**架条露着、且是从图标打开的架窗**时成立：其余情况退回 `MODAL_FIXED_GAP` 那一档。
 */
export const MODAL_FILL_EDGE_GAP = 0;

/**
 * 非全屏「铺满」档的下沿留白：架条顶边 + 箭尖到架条的间距 + 箭头本身。
 * 从图标打开的架窗共用这一个数——架条露着时框体底边就浮在它上方一档，
 * 那枚指着激活图标的箭头正好落在这一段里，不另算一套下沿。
 */
export const MODAL_FILL_BOTTOM_GAP =
  SHELF_BAR_TOP + SHELF_ARROW_GAP + SHELF_ARROW_HEIGHT;

/**
 * 「非铺满」档的四周留白：宽度走 `size`、高度随内容，框体居中后上下外边距一致。
 * 内容量确定、明显不多的窗（确认、短表单、快捷命令这类）用它；
 * 「铺满」档不成立时（页面里的弹窗、架条收起时的架窗）也落这一档：上下同一档留白、
 * 宽度走 `size`、框体居中——就是统一之前的页面弹窗。
 */
export const MODAL_FIXED_GAP = 80;
