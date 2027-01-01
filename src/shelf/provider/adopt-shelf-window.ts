/**
 * 就地换口径：架窗本来就开着、正显示这一条，而用户又从列表里点了它一下。
 *
 * 这一次是**从页面点开的**，所以窗内翻篇该按页面列表、关窗该缩回页面上那一格
 * （`openedFrom: 'page'` + `anchor`）。但窗已经看得见，不能「重开」：不跑几何动画
 * （`animate: 'none'` 让宿主走就地复位）、不重挂窗口体；只换槽位上的口径与落点。
 *
 * 不换口径就是一类错位：点了图标打开的窗留在架口径，列表里点同一条也按架条目翻篇、
 * 关窗回图标，与「从哪打开就切哪一份」相背。
 */

import type { MutableRefObject } from 'react';

import type { PointerOrigin } from '@/utils/pointer-origin';

import type { ShelfWindowSlot } from '../shelf-window';
import type { ShelfEntry, ShelfWindowOpenedFrom } from '../types';

type AdoptShelfWindowOptions = {
  /** 这一次打开的落点（列表里点那一下） */
  anchor: PointerOrigin | null;
  /** 窗里正显示的那一条（与列表点是同一条） */
  entry: ShelfEntry;
  openedFrom: ShelfWindowOpenedFrom;
  setWindow: (slot: ShelfWindowSlot) => void;
  windowRef: MutableRefObject<ShelfWindowSlot | null>;
};

export const adoptShelfWindow = ({
  anchor,
  entry,
  openedFrom,
  setWindow,
  windowRef,
}: AdoptShelfWindowOptions): void => {
  const { current } = windowRef;

  // 只认开着的窗：收起中、停泊中的那扇马上就不在屏上，口径留给下次真打开时定
  if (current === null || current.phase !== 'opening') {
    return;
  }

  setWindow({
    ...current,
    anchor,
    animate: 'none',
    contentEntry: entry,
    entry,
    openedFrom,
    removeOnExit: false,
  });
};
