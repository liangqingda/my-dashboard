/**
 * 渲染前读一次整组设置。
 *
 * 只有 `main.tsx` 用：Mantine 的初始配色必须在第一次渲染前就知道，否则会先按默认浅色
 * 画一帧再跳成深色。运行中的读写一律走 `useSettings`，这里不缓存、不订阅。
 */

import { readStoredString } from '@/utils/local-storage';

import { APP_SETTINGS_STORAGE_KEY } from '../constants';
import type { AppSettings } from '../types';

import { APP_SETTINGS_CODEC } from './settings-codec';

/** 读存储里的整组设置；没写过 / 被改坏时逐字段回落默认 */
export const readStoredAppSettings = (): AppSettings =>
  APP_SETTINGS_CODEC.decode(readStoredString(APP_SETTINGS_STORAGE_KEY));
