/**
 * 这一窗关掉时怎么收场：页面里唤起的按页面口径淡出、回列表（实例卸载、条目留在架里），
 * 点图标打开的收进置物架（要不要保活由窗的种类定）。
 *
 * 三处要这个判定——关闭按钮（`requestCloseWindow`）、收起到置物架（`shelf-minimize`，窗自己的收进动作
 * 与点回图标）、点图标时的兜底收起（`restore-shelf-window`）——都问这一处，别再各自写一遍三元：
 * 口径一处分叉，就会出现「从列表打开的窗有时候回图标、有时候回列表」。
 */

import type { ShelfWindowOpenedFrom } from '../types';

export const closeExitOf = (
  openedFrom: ShelfWindowOpenedFrom,
): 'minimize' | 'dismiss' => (openedFrom === 'page' ? 'dismiss' : 'minimize');
