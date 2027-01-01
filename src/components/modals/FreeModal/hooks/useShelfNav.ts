/**
 * 置物架窗口的 header 计数与 ← / → / `[` / `]`：默认报置物架条目，而不是窗内内容的翻篇。
 * 方括号在这类窗里不翻内容，改走这一份步进（外壳按 `bracketNav` 传给 `useModalShortcuts`）。
 * 方向键被媒体占去时（视频里的快进 / 后退），header 照样按架条目排，tip 改挂 `[ · ] · ⌘← · ⌘→`
 * ——那一刻还能切条目的只剩方括号与 `⌘←` / `⌘→`。
 *
 * **页面里点开、由架窗接管的这一扇例外**（`usesShelfNav: false`）：它是从页面唤起的，
 * 上一个 / 下一个就该切页面这份列表——header 报内容自己的计数与箭头，与页面弹窗同口径；
 * 切置物架条目仍走图标点击与 `⌘←` / `⌘→`。只有点图标打开的窗才按置物架条目排。
 *
 * 位置取值优先「窗里正在显示的那一条」，它没收录时退回「这扇窗挂着的图标」——
 * 窗内翻篇是这扇窗临时换了内容，计数仍要报它挂在哪颗图标上。
 * **计数与「上一个 / 下一个」同读一份格子**（`shelfStepEntries`，经 `useShelfStepEntries`）：
 * 系统设置把切换范围选成「组内」时，计数也只数它那一组，按箭头走的就是这几格，
 * 不会「报整架第 3 条、按下去却掉到另一组」。文件目录列表也读这同一份格子。
 */

import { useShelfOptional } from '@/shelf/hooks/useShelf';
import { useSettings } from '@/settings/hooks/useSettings';

import type { FreeModalShelf, FreeModalNav } from '../types';

import { useShelfStepEntries } from './useShelfStepEntries';

type ShelfNav = {
  /** `←` / `→` 的去向：置物架窗口切置物架条目（方向键被媒体占去的窗不生效） */
  arrowNav: FreeModalNav | undefined;
  /** header 上的计数与箭头 */
  headerNav: FreeModalNav | undefined;
};

export const useShelfNav = (
  shelf: FreeModalShelf | undefined,
  nav: FreeModalNav | undefined,
  /** 方向键是否真的切架条目：视频这类把 ← / → 交给了媒体，tip 要改挂 `[ · ] · ⌘← · ⌘→` */
  arrowSteps = true,
  /** 这扇架窗的翻篇是否按置物架条目切（页面里点开接管的窗传 false，跟着内容列表） */
  usesShelfNav = true,
): ShelfNav => {
  const context = useShelfOptional();
  const { settings } = useSettings();
  const { entries: stepEntries, index } = useShelfStepEntries(shelf);

  if (shelf?.origin !== 'shelf' || context === null || context.entries.length === 0) {
    return { arrowNav: undefined, headerNav: nav };
  }

  /* 页面唤起的窗：与页面弹窗同一套计数与箭头，方向键也留给内容 */
  if (!usesShelfNav) {
    return { arrowNav: undefined, headerNav: nav };
  }

  /** 「组内」这一档切的就是置物架页上同一段（同页面、同文件夹链）那几条，文案与计数都别再按整条置物架说 */
  const inGroup = settings.shelfStepScope === 'group';
  const stepNav: FreeModalNav = {
    /* 认不出格位时的占位：`arrowNav` 不显示计数，只有 `headerNav` 读它 */
    index: index === -1 ? 1 : index + 1,
    disabled: stepEntries.length < 2,
    nextLabel: inGroup ? '下一个同组窗口' : '下一个置物架窗口',
    onNext: () => {
      context.stepWindow(1);
    },
    onPrevious: () => {
      context.stepWindow(-1);
    },
    previousLabel: inGroup ? '上一个同组窗口' : '上一个置物架窗口',
    shortcutHint: arrowSteps ? '[ · ] · ← · →' : '[ · ] · ⌘← · ⌘→',
    total: stepEntries.length,
  };

  return {
    arrowNav: stepNav,
    /* 两条都不在置物架里（正在关窗）：没有可靠的格子可报，退回内容自己的翻篇 */
    headerNav: index === -1 ? nav : stepNav,
  };
};
