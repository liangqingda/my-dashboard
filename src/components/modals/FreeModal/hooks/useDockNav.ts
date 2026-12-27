/**
 * 程序坞窗口的 header 计数与 ← / → / `[` / `]`：默认报程序坞条目，而不是窗内内容的翻篇。
 * 方括号在这类窗里不翻内容，改走这一份步进（外壳按 `bracketNav` 传给 `useModalShortcuts`）。
 * 方向键被媒体占去时（视频里的快进 / 后退），header 照样按坞条目排，tip 改挂 `[ · ] · ⌘← · ⌘→`
 * ——那一刻还能切条目的只剩方括号与 `⌘←` / `⌘→`。
 *
 * **页面里点开、由坞窗接管的这一扇例外**（`usesDockNav: false`）：它是从页面唤起的，
 * 上一个 / 下一个就该切页面这份列表——header 报内容自己的计数与箭头，与页面弹窗同口径；
 * 切程序坞条目仍走图标点击与 `⌘←` / `⌘→`。只有点图标打开的窗才按程序坞条目排。
 * 自带内容翻篇的阅读窗（`ownContentNav`）同此口径：点图标从坞里打开也跟内容走。
 *
 * 位置取值优先「窗里正在显示的那一条」，它没收录时退回「这扇窗挂着的图标」——
 * 窗内翻篇是这扇窗临时换了内容，计数仍要报它挂在哪颗图标上。
 * **计数与「上一个 / 下一个」同读一份格子**（`dockStepShelf`）：系统设置把切换范围选成「组内」时，
 * 计数也只数它那一组，按箭头走的就是这几格，不会「报整坞第 3 条、按下去却掉到另一组」。
 */

import { useDockOptional } from '@/dock/hooks/useDock';
import { dockStepShelf } from '@/dock/utils/dock-window-target';
import { useSettings } from '@/settings/hooks/useSettings';

import type { FreeModalDock, FreeModalNav } from '../types';

type DockNav = {
  /** `←` / `→` 的去向：程序坞窗口切程序坞条目（方向键被媒体占去的窗不生效） */
  arrowNav: FreeModalNav | undefined;
  /** header 上的计数与箭头 */
  headerNav: FreeModalNav | undefined;
};

export const useDockNav = (
  dock: FreeModalDock | undefined,
  nav: FreeModalNav | undefined,
  /** 方向键是否真的切坞条目：视频这类把 ← / → 交给了媒体，tip 要改挂 `[ · ] · ⌘← · ⌘→` */
  arrowSteps = true,
  /** 这扇坞窗的翻篇是否按程序坞条目切（页面里点开接管的窗传 false，跟着内容列表） */
  usesDockNav = true,
  /** 阅读类窗自带内容翻篇：header 与方向键都跟内容走，不切坞条目 */
  ownContentNav = false,
): DockNav => {
  const context = useDockOptional();
  const { settings } = useSettings();

  if (dock?.origin !== 'dock' || context === null || context.entries.length === 0) {
    return { arrowNav: undefined, headerNav: nav };
  }

  /* 页面唤起的窗、或自带内容列表的阅读窗：与页面弹窗同一套计数与箭头，方向键也留给内容 */
  if (!usesDockNav || ownContentNav) {
    return { arrowNav: undefined, headerNav: nav };
  }

  const { entries } = context;
  const { index, entries: shelf } = dockStepShelf(
    entries,
    dock.id,
    context.windowOwnerId ?? dock.surfaceId ?? dock.id,
    settings.dockStepScope,
  );
  /** 「组内」这一档切的就是程序坞页上同一段（同页面、同文件夹链）那几条，文案与计数都别再按整条程序坞说 */
  const inGroup = settings.dockStepScope === 'group';
  const stepNav: FreeModalNav = {
    /* 认不出格位时的占位：`arrowNav` 不显示计数，只有 `headerNav` 读它 */
    index: index === -1 ? 1 : index + 1,
    disabled: shelf.length < 2,
    nextLabel: inGroup ? '下一个同组窗口' : '下一个程序坞窗口',
    onNext: () => {
      context.stepWindow(1);
    },
    onPrevious: () => {
      context.stepWindow(-1);
    },
    previousLabel: inGroup ? '上一个同组窗口' : '上一个程序坞窗口',
    shortcutHint: arrowSteps ? '[ · ] · ← · →' : '[ · ] · ⌘← · ⌘→',
    total: shelf.length,
  };

  return {
    arrowNav: stepNav,
    /* 两条都不在程序坞里（正在关窗）：没有可靠的格子可报，退回内容自己的翻篇 */
    headerNav: index === -1 ? nav : stepNav,
  };
};
