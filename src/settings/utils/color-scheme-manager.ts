/**
 * 不落盘的配色管理器。
 *
 * 配色只有一个来源：`app:settings` 的 `colorScheme`（`SettingsProvider` 把它同步给 Mantine）。
 * 组件库自带的 localStorage 管理器会在 `mantine-color-scheme-value` 再存一份，刷新时还会
 * 用它盖掉设置里的值——两处各记一半，关掉 / 改掉设置都不作数。这里读永远回落
 * `defaultColorScheme`（`main.tsx` 传的就是存储里那一档），写只作用于本次运行。
 */

import type { MantineColorSchemeManager } from '@mantine/core';

export const MEMORY_COLOR_SCHEME_MANAGER: MantineColorSchemeManager = {
  get: (defaultValue) => defaultValue,
  set: () => undefined,
  subscribe: () => undefined,
  unsubscribe: () => undefined,
  clear: () => undefined,
};
