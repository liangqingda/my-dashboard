/**
 * 顶栏系统设置面板的常量：弹层尺寸与各档文案。
 *
 * 文案直接写全（「只留一组」这类），不靠图标猜：一档两三个字的选择项
 * 在 560px 弹层里排得开，读者不用点开才知道选的是哪一档。
 */

/**
 * 弹层宽度：与文件页设置同宽（560），置物架组两行两列（动效 / 范围、分组 / 视频上限）
 * 各排得下，预览组的三项开关也能各排一行；窄屏上按视口留 24px 边距，
 * 不把弹层顶出屏幕（`min()` 直接交给 Popover 的 width）。
 */
export const SETTINGS_PANEL_WIDTH = 'min(560px, calc(100vw - 24px))';

/** 弹层最大高度：外观 / 置物架 / 弹窗 / 预览 / 快捷键五组，超出在弹层内部滚动，封顶在视口八成以内 */
export const SETTINGS_PANEL_MAX_HEIGHT = 'min(76vh, 640px)';

/** 毛玻璃浓度的滑块档距（%）：5% 一档，拖一下就看得出深浅变化 */
export const GLASS_STRENGTH_STEP = 5;

/** 全站配色三档：跟随系统时由系统深浅决定，切换系统外观当场生效 */
export const COLOR_SCHEME_OPTIONS = [
  { label: '跟随系统', value: 'auto' },
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
];

/** 架窗「上一个 / 下一个」的两档文案：只在置物架页上它所在那一组（同页面、同文件夹链）里绕，还是跨组切整条置物架 */
export const SHELF_STEP_SCOPE_OPTIONS = [
  { label: '组内', value: 'group' },
  { label: '全部', value: 'all' },
];

/** 置物架页分组展开的两档文案：打开一组时收起其它组，还是各段各管各的 */
export const SHELF_GROUP_ACCORDION_OPTIONS = [
  { label: '只留一组', value: 'on' },
  { label: '可同时展开', value: 'off' },
];

/** Markdown 预览续读的两档文案 */
export const READING_RESUME_OPTIONS = [
  { label: '续读', value: 'on' },
  { label: '从头读', value: 'off' },
];

/** 视频预览续播的两档文案 */
export const PLAYBACK_RESUME_OPTIONS = [
  { label: '续播', value: 'on' },
  { label: '从头播', value: 'off' },
];

/** 续读 / 续播作用范围的两档文案：只对置物架恢复窗生效，还是所有弹窗都生效 */
export const RESUME_SCOPE_OPTIONS = [
  { label: '仅置物架', value: 'shelf' },
  { label: '所有弹窗', value: 'all' },
];

/** 预览换块动效的两档文案：滑动与置物架换窗同一套，直接切换就是原样换内容 */
export const SWITCH_MOTION_OPTIONS = [
  { label: '滑动', value: 'slide' },
  { label: '直接切换', value: 'instant' },
];
