/**
 * 这扇架窗是被谁唤起来的（`ShelfWindowOpenedFrom`）：宿主按槽位给值，
 * `FreeModal`（及视频预览自己的键位 / 设置面板）据此决定「上一个 / 下一个」切哪一份列表。
 *
 * 不在架窗宿主里的弹窗（页面弹窗）读到默认 `shelf`，但那些窗的 `origin` 不是 `shelf`，
 * 外层的架窗翻篇口径根本不会看它——默认值只是让「没有上下文」与改造前的行为一致。
 */

import { createContext, useContext } from 'react';

import type { ShelfWindowOpenedFrom } from '../types';

export const ShelfWindowOpenedFromContext =
  createContext<ShelfWindowOpenedFrom>('shelf');

export const useShelfWindowOpenedFrom = (): ShelfWindowOpenedFrom =>
  useContext(ShelfWindowOpenedFromContext);
