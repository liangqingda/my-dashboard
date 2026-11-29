/**
 * 系统设置面板的 props。
 */

import type { AppSettings, DockButtonMode } from '@/settings/types';

/** 面板入参：设置值由顶栏层读，面板只排字段并把改动回传 */
export type SettingsPanelProps = {
  /** 当前整组设置 */
  settings: AppSettings;
  /** 改一组字段 */
  onChange: (patch: Partial<AppSettings>) => void;
  /** 打开网站背景选择弹窗 */
  onOpenBackgroundPicker: () => void;
  /** 恢复默认背景：撤掉网站背景图，回到主题底色 */
  onRestoreWallpaper: () => void;
};

/** 收坞口径的分段控件取值是字符串，面板里收回设置类型 */
export type SettingsDockButtonValue = DockButtonMode;
