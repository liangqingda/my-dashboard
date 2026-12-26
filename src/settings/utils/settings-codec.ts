/**
 * 整组设置的编解码：一个 JSON 对象进出 localStorage。
 *
 * 逐字段校验而不是整份信任：手工改坏一项只回落到那一项的默认值，
 * 其余偏好照常保留（毛玻璃浓度被写成 `abc` 不该顺手把背景也清掉）。
 */

import { isObject } from '@/utils/is-object';
import type { StoredCodec } from '@/utils/local-storage';

import {
  DEFAULT_APP_SETTINGS,
  DOCK_VIDEO_LIMIT_MAX,
  DOCK_VIDEO_LIMIT_MIN,
  GLASS_STRENGTH_MAX,
  GLASS_STRENGTH_MIN,
} from '../constants';
import type {
  AppSettings,
  ColorSchemePreference,
  DockButtonMode,
  DockStepScope,
  ResumeScope,
  SwitchMotionMode,
} from '../types';

/** 配色只有三档，脏值回落默认（固定浅色） */
const readColorScheme = (value: unknown): ColorSchemePreference =>
  value === 'auto' || value === 'light' || value === 'dark'
    ? value
    : DEFAULT_APP_SETTINGS.colorScheme;

/** 收坞口径只有两档，脏值回落「只加入程序坞」 */
const readDockButton = (value: unknown): DockButtonMode =>
  value === 'minimize' ? 'minimize' : 'collect';

/** 坞窗切换范围只有两档，脏值回落默认（整条程序坞，与加这项设置之前一致） */
const readDockStepScope = (value: unknown): DockStepScope =>
  value === 'group' ? 'group' : DEFAULT_APP_SETTINGS.dockStepScope;

/** 换块动效只有两档，脏值回落默认（滑动） */
const readSwitchMotion = (value: unknown): SwitchMotionMode =>
  value === 'instant' ? 'instant' : DEFAULT_APP_SETTINGS.switchMotion;

/** 续读 / 续播作用范围只有两档，脏值回落默认（只对程序坞生效） */
const readResumeScope = (value: unknown): ResumeScope =>
  value === 'all' ? 'all' : 'dock';

/** 开关项：只有明确写了 `false` 才算关，缺失 / 脏值都按默认（开）处理 */
const readFlag = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

/** 浓度：0–100 的整数百分比，越界或不是数字回落默认 */
const readGlassStrength = (value: unknown): number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= GLASS_STRENGTH_MIN &&
  value <= GLASS_STRENGTH_MAX
    ? Math.round(value)
    : DEFAULT_APP_SETTINGS.glassStrength;

/** 背景：空串、非字符串一律当作没设 */
const readWallpaper = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null;

/** 程序坞视频上限：1–4 的整数，越界 / 小数 / 非数字回落默认（1） */
const readDockVideoLimit = (value: unknown): number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= DOCK_VIDEO_LIMIT_MIN &&
  value <= DOCK_VIDEO_LIMIT_MAX
    ? value
    : DEFAULT_APP_SETTINGS.dockVideoLimit;

/** `app:settings` 的编解码：JSON 进、逐字段校验后出整组设置 */
export const APP_SETTINGS_CODEC: StoredCodec<AppSettings> = {
  decode: (raw) => {
    if (raw === null) {
      return { ...DEFAULT_APP_SETTINGS };
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ...DEFAULT_APP_SETTINGS };
    }

    if (!isObject(parsed)) {
      return { ...DEFAULT_APP_SETTINGS };
    }

    return {
      colorScheme: readColorScheme(parsed.colorScheme),
      dockButton: readDockButton(parsed.dockButton),
      dockGroupAccordion: readFlag(
        parsed.dockGroupAccordion,
        DEFAULT_APP_SETTINGS.dockGroupAccordion,
      ),
      dockStepScope: readDockStepScope(parsed.dockStepScope),
      dockVideoLimit: readDockVideoLimit(parsed.dockVideoLimit),
      glassStrength: readGlassStrength(parsed.glassStrength),
      imageFullscreen: readFlag(
        parsed.imageFullscreen,
        DEFAULT_APP_SETTINGS.imageFullscreen,
      ),
      markdownFullscreen: readFlag(
        parsed.markdownFullscreen,
        DEFAULT_APP_SETTINGS.markdownFullscreen,
      ),
      resumePlayback: readFlag(
        parsed.resumePlayback,
        DEFAULT_APP_SETTINGS.resumePlayback,
      ),
      resumeReading: readFlag(
        parsed.resumeReading,
        DEFAULT_APP_SETTINGS.resumeReading,
      ),
      resumeScope: readResumeScope(parsed.resumeScope),
      switchMotion: readSwitchMotion(parsed.switchMotion),
      videoFullscreen: readFlag(
        parsed.videoFullscreen,
        DEFAULT_APP_SETTINGS.videoFullscreen,
      ),
      wallpaper: readWallpaper(parsed.wallpaper),
    };
  },
  encode: (value) => JSON.stringify(value),
};
