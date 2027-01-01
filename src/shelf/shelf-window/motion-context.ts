/**
 * 这扇架窗的开窗动画归谁：
 *
 * - `self`：由 `FreeModal` 自己从「用户点的那颗图标」长出来，和页面里打开的弹窗是同一套
 *   （`useModalMotion`）。取数慢也只是这一趟动画内部骨架换正文，不会先露一屏再重播。
 * - `host`：架内换窗的整屏滑动、或原地把内容换回自己那条，由 `ShelfWindowHost` 摆框体，
 *   弹窗那边别再叠一层开窗动画。
 *
 * 默认 `self`：弹窗不在架窗宿主里（页面里打开）时本来就走自己那套。
 */

import { createContext, useContext } from 'react';

export type ShelfWindowMotion = 'self' | 'host';

export const ShelfWindowMotionContext = createContext<ShelfWindowMotion>('self');

export const useShelfWindowMotion = (): ShelfWindowMotion =>
  useContext(ShelfWindowMotionContext);

/**
 * 这扇窗是否「收进置物架但没卸载」（见 `src/shelf/README.md` 的「收架不卸载」）。
 *
 * 宿主在收起动画结束后把窗停在原地、只把框体藏起来；窗里的组件据此把 `opened` 传成假、
 * 并把 `keepMounted` 交给 `FreeModal`——媒体实例留在 DOM 里，再点图标接着用。
 * 默认 `false`：页面里的弹窗与普通架窗关掉就卸载。
 */
export const ShelfWindowParkedContext = createContext(false);

export const useShelfWindowParked = (): boolean =>
  useContext(ShelfWindowParkedContext);
