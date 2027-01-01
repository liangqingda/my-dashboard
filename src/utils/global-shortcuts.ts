/**
 * 全站快捷键的唯一登记处：布局层的监听与顶栏设置里的速查表都读这一份。
 *
 * 只有「不依赖某一页、在页面与弹窗里都生效」的键位才登记在这里；弹窗内的键位归
 * `FreeModal`（见 `hooks/useModalShortcuts`），页面级键位归 `MenuContentLayout`，不重复登记。
 * 改键位必须同时改监听处与这份速查，否则会出现「按得动、说明还是旧的」。
 */

/** 一条全站快捷键：动作与要按的键 */
export type GlobalShortcut = {
  /** 这一下做什么 */
  action: string;
  /** 键位：逐枚画成键帽，例如 `['⌘', '←']` */
  keys: readonly string[];
};

/** 置物架开合的单键：大小写都认，不在输入框里生效 */
export const SHELF_TOGGLE_KEY = 'j';

/** 全站快捷键速查：顶栏设置面板按这一份列，顺序就是展示顺序 */
export const GLOBAL_SHORTCUTS: readonly GlobalShortcut[] = [
  { action: '展开 / 收起置物架（全屏时也可用）', keys: ['J'] },
  { action: '切换置物架窗口', keys: ['⌘←', '⌘→'] },
];
