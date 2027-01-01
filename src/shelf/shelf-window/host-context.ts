/**
 * 子树是否挂在某扇架窗宿主里。
 *
 * 宿主里再开的二层弹窗属于前台这扇架窗，
 * 不能被「页面弹窗退居背景」那套口径压成只读——否则它的空格 / Esc / 翻篇与焦点陷阱
 * 全被关掉。宿主之外默认 `false`：页面上另开的弹窗背后浮着架窗时，照常把快捷键与
 * 焦点让给顶层架窗。
 */

import { createContext, useContext } from 'react';

export const ShelfWindowHostContext = createContext(false);

export const useShelfWindowHosted = (): boolean =>
  useContext(ShelfWindowHostContext);
