/**
 * 这扇坞窗的开窗动画归谁：
 *
 * - `self`：由 `FreeModal` 自己从「用户点的那颗图标」长出来，和页面里打开的弹窗是同一套
 *   （`useModalMotion`）。取数慢也只是这一趟动画内部骨架换正文，不会先露一屏再重播。
 * - `host`：坞内换窗的整屏滑动、或原地把内容换回自己那条，由 `DockWindowHost` 摆框体，
 *   弹窗那边别再叠一层开窗动画。
 *
 * 默认 `self`：弹窗不在坞窗宿主里（页面里打开）时本来就走自己那套。
 */

import { createContext, useContext } from 'react';

export type DockWindowMotion = 'self' | 'host';

export const DockWindowMotionContext = createContext<DockWindowMotion>('self');

export const useDockWindowMotion = (): DockWindowMotion =>
  useContext(DockWindowMotionContext);
