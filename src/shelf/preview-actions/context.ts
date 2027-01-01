/**
 * 预览能力桥的 React 上下文：页面挂载时登记动作，置物架窗口按当前条目 id 读取。
 * 与 `shelf/context.ts`、`services/context.ts` 同一形态——context 只做值容器，
 * Provider 在 `provider/`，读取 / 登记 hook 在 `hooks/`。
 */

import { createContext } from 'react';

import type { PreviewShelfActions } from './types';

/** 当前登记的能力；没有页面挂载时为 null */
export const PreviewShelfActionsContext =
  createContext<PreviewShelfActions | null>(null);

/** 登记 / 注销能力；页面卸载时会传 null */
export type PreviewShelfActionsSetter = (
  actions: PreviewShelfActions | null,
) => void;

export const PreviewShelfActionsSetterContext =
  createContext<PreviewShelfActionsSetter | null>(null);
