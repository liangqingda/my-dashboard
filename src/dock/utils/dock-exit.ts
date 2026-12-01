/**
 * 这一窗关掉时怎么收场：页面里唤起的按页面口径淡出、回列表（实例卸载、条目留在坞里），
 * 点图标打开的收进程序坞（要不要保活由窗的种类定）。
 *
 * 三处要这个判定——关闭按钮（`requestCloseWindow`）、收起到程序坞（`dock-minimize`，header 按设置收进
 * 那一档与点回图标）、点图标时的兜底收起（`restore-dock-window`）——都问这一处，别再各自写一遍三元：
 * 口径一处分叉，就会出现「从列表打开的窗有时候回图标、有时候回列表」。
 */

import type { DockWindowOpenedFrom } from '../types';

export const closeExitOf = (
  openedFrom: DockWindowOpenedFrom,
): 'minimize' | 'dismiss' => (openedFrom === 'page' ? 'dismiss' : 'minimize');
