/**
 * 应用级设置的容器：读写 `app:settings`，并把「配色」「毛玻璃浓度」与「是否设了网站背景」
 * 落到根节点上。
 *
 * 三者都必须写在 `documentElement` 而不是某个布局节点：弹窗走 portal 挂在 body 下，
 * 只挂在 AppShell 上的变量它拿不到，遮罩 / 浮层玻璃、弹窗里的表头就调不动；
 * 配色也靠根节点的 `data-mantine-color-scheme` 换整套令牌。
 */

import { useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useComputedColorScheme, useMantineColorScheme } from '@mantine/core';

import { useStoredState } from '@/hooks/useStoredState';

import { APP_SETTINGS_STORAGE_KEY } from '../constants';
import { SettingsContext } from '../context';
import { APP_SETTINGS_CODEC } from '../utils/settings-codec';
import type { AppSettings } from '../types';

/** 全站玻璃浓度对应的 CSS 变量（配方见 `src/styles/global.scss` 的 `--app-glass-*`） */
const GLASS_STRENGTH_VARIABLE = '--app-glass-strength';

const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useStoredState(
    APP_SETTINGS_STORAGE_KEY,
    APP_SETTINGS_CODEC,
  );
  /**
   * 配色以设置里的 `colorScheme` 为准：`auto` 时 Mantine 自己盯系统深浅变化。
   * 首帧的初始值由 `main.tsx` 传给它，这里只负责之后的每次改动。
   */
  const { setColorScheme } = useMantineColorScheme();
  /** 背景图只在暗色主题铺：亮色切回默认底色，存的路径保留，切回暗色再生效 */
  const isDark = useComputedColorScheme('light') === 'dark';

  /**
   * 同一轮里连改两项（如「设背景 + 关面板」）时，`settings` 还是上一次渲染的值，
   * 直接展开会把另一项改回旧值；事件里读这份最新的整组再合并。
   */
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const update = useCallback(
    (patch: Partial<AppSettings>) => {
      const next = { ...settingsRef.current, ...patch };

      settingsRef.current = next;
      setSettings(next);
    },
    [setSettings],
  );

  useEffect(() => {
    setColorScheme(settings.colorScheme);
  }, [setColorScheme, settings.colorScheme]);

  useEffect(() => {
    const root = document.documentElement;

    root.style.setProperty(
      GLASS_STRENGTH_VARIABLE,
      `${settings.glassStrength}%`,
    );
  }, [settings.glassStrength]);

  /** 设了背景且当前是暗色时给根节点打标记：表头等跨 portal 的面从 `[data-wallpaper]` 换口径 */
  useEffect(() => {
    document.documentElement.toggleAttribute(
      'data-wallpaper',
      settings.wallpaper !== null && isDark,
    );
  }, [settings.wallpaper, isDark]);

  return (
    <SettingsContext.Provider value={{ settings, update }}>
      {children}
    </SettingsContext.Provider>
  );
};

export default SettingsProvider;
