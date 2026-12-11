/**
 * 语气 → 颜色类：常规走样式里的弱色，另外三档各自覆盖颜色。
 * 只有需要改色的语气才给类，`normal` 用 undefined 表示「不额外加类」。
 */

import type { FreeIconActionTone } from './types';

import styles from './index.scss';

/** 各语气对应的颜色类 */
export const TONE_CLASS: Record<FreeIconActionTone, string | undefined> = {
  accent: styles.accent,
  danger: styles.danger,
  normal: undefined,
  ok: styles.ok,
  soft: styles.soft,
};
