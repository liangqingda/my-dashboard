/**
 * 应用级设置的 React 上下文：顶栏设置面板、布局外壳、弹窗与预览 hook 都从这里取。
 * Provider 挂在 App 上（`App.tsx`），所以切页面后设置不重读、也不丢。
 */

import { createContext } from 'react';

import type { SettingsContextValue } from './types';

/** 设置上下文：值为 null 表示 Provider 还没挂上（由 `useSettings` 报错） */
export const SettingsContext = createContext<SettingsContextValue | null>(null);
