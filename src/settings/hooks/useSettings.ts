import { useContext } from 'react';

import { SettingsContext } from '../context';
import type { SettingsContextValue } from '../types';

/**
 * 读 / 改全站设置的唯一入口。
 *
 * 没有 Provider 时直接报错，不回落默认值：静默给一份「假设置」会让调整看起来生效、
 * 实际没落盘，比直接暴露挂载错误更难查。
 */
export const useSettings = (): SettingsContextValue => {
  const value = useContext(SettingsContext);

  if (value === null) {
    throw new Error('设置未初始化：请把 SettingsProvider 挂到 App 层');
  }

  return value;
};
