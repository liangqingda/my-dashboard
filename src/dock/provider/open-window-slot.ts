/**
 * 开窗槽位：空场从图标长出、坞内滑动换窗只差 `animate` / `direction`。
 * 只按入参拼一份槽位，不碰状态，调用方自己决定是「新开」还是「换窗」。
 */

import type { PointerOrigin } from '@/utils/pointer-origin';

import type { DockWindowSlot } from '../dock-window';
import type { DockEntry, DockWindowOpenedFrom } from '../types';

export const openWindowSlot = (
  Component: DockWindowSlot['Component'],
  entry: DockEntry,
  openedFrom: DockWindowOpenedFrom,
  anchor: PointerOrigin | null,
  animate: DockWindowSlot['animate'],
): DockWindowSlot => ({
  Component,
  animate,
  anchor,
  contentEntry: entry,
  entry,
  openedFrom,
  phase: 'opening',
  removeOnExit: false,
});
