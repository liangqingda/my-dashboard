/**
 * 弹窗与程序坞的关系状态：这一窗是否算「已收录」，以及全屏态要不要上报给程序坞条。
 *
 * 页面弹窗打开时，程序坞里可能已经有同 id 的条目（之前收过一次），这时它算已收录；
 * 只有这种窗关闭才回坞，普通未收录弹窗照常关闭。
 */

import { useCallback, useEffect, useId, useRef } from 'react';

import { useDockWindowHosted } from '@/dock/dock-window/host-context';
import { useDockOptional } from '@/dock/hooks/useDock';
import type { DockDescriptor } from '@/dock/types';

type UseModalDockStateParams = {
  /** 本窗的程序坞描述 */
  dock?: DockDescriptor;
  /** 程序坞里是否已有同 id 条目 */
  canRemove: boolean;
  /** 这一窗是不是某颗图标的窗（点图标打开的坞窗）：页面唤起的窗不占图标归属 */
  fromIcon: boolean;
  /** 当前是否处于全屏（CSS / 浏览器都算） */
  fullscreenActive: boolean;
  /** 弹窗是否打开 */
  opened: boolean;
};

/** 返回关闭口径与「是否退成背景层」；全屏态在打开期间同步给程序坞 */
export const useModalDockState = ({
  canRemove,
  dock,
  fromIcon,
  fullscreenActive,
  opened,
}: UseModalDockStateParams) => {
  const dockContext = useDockOptional();
  const hostedInDockWindow = useDockWindowHosted();
  const fallbackModalId = useId();
  const modalFullscreenId = dock?.id ?? fallbackModalId;

  /*
   * 页面弹窗只有程序坞里确实存在当前这条时才算「已收录」。
   * 程序坞窗口（`origin: 'dock'`）永远算收录：它是某颗图标的窗，窗内翻篇只换内容，
   * 关闭动作（Esc / 遮罩 / 空格 / X）不该跟着内容退回普通关闭口径（`canRemove` 按 `surfaceId` 算）。
   * header 那颗收坞按钮是另一档口径：它按「窗里正在显示的那条在不在坞里」判（`contentDocked`），
   * 翻到坞外内容时该出「加入程序坞」。
   */
  const docked =
    dock !== undefined && dock.disabled !== true && canRemove;

  /**
   * 页面弹窗背后的程序坞窗口还开着时，这一层退成只读背景：
   * 快捷键与焦点都让给顶层，避免两个 F 同时触发全屏请求。
   * 按「有没有坞窗」判，而不是按激活的条目 id —— 坞窗翻到别的内容时图标归属会变，
   * 但那一层仍然是顶层。挂在坞窗宿主子树里的二层弹窗例外：它是前台坞窗自己的上层，
   * 不是浮在坞窗背后的页面弹窗。
   */
  const backgroundDockWindow =
    !hostedInDockWindow &&
    dock?.origin === 'page' &&
    dockContext !== null &&
    dockContext.windowOwnerId !== null;

  /*
   * 窗开着、内容却翻到程序坞外：这一窗此刻不代表任何一颗图标，
   * 图标上叠的是「恢复到它自己那条」的 hover 态（见 `DockProvider` 的 `hoverEntryId`）。
   * 空格这时与点窗外那颗图标同口径——装回自己的内容，而不是把窗收起来 / 关掉。
   * 只属于点图标打开的窗：页面里点开接管的窗没有「挂着哪颗图标」这回事，
   * 翻到坞外内容就是普通翻篇，空格照它自己的去向走。
   */
  const offDock =
    dock?.origin === 'dock' &&
    fromIcon &&
    dockContext !== null &&
    !dockContext.entries.some((entry) => entry.id === dock.id);

  /**
   * X 摘掉这一颗图标之后窗还留着（坞窗、且坞里还有别的条目可切）：那一手已经不等于「关窗」，
   * header 的提示与文案按「只移除」口径走（见 `CloseAction/utils.ts`）。
   */
  const removeKeepsWindow =
    docked &&
    dock.origin === 'dock' &&
    dockContext !== null &&
    dockContext.entries.length > 1;

  const dockRef = useRef(dock);
  const dockContextRef = useRef(dockContext);

  // 事件里读最新值、又不在渲染阶段写 ref：提交后再同步
  useEffect(() => {
    dockRef.current = dock;
  }, [dock]);

  useEffect(() => {
    dockContextRef.current = dockContext;
  }, [dockContext]);

  /** 装回这一窗自己的内容：与点窗外那颗图标同一口径，不收起、不重挂窗实例 */
  const restoreOwnerEntry = useCallback(() => {
    const context = dockContextRef.current;
    const descriptor = dockRef.current;

    if (
      context === null ||
      descriptor === undefined ||
      descriptor.origin !== 'dock'
    ) {
      return;
    }

    context.restore(
      context.windowOwnerId ?? descriptor.surfaceId ?? descriptor.id,
    );
  }, []);

  const reportFullscreen = dockContext?.reportFullscreen;
  const reportWindowEntry = dockContext?.reportWindowEntry;

  useEffect(() => {
    if (dock?.origin !== 'dock' || !opened || reportWindowEntry === undefined) {
      return undefined;
    }

    reportWindowEntry(dock.id);

    return () => reportWindowEntry(null);
  }, [dock?.id, dock?.origin, opened, reportWindowEntry]);

  useEffect(() => {
    if (reportFullscreen === undefined || !opened || !fullscreenActive) {
      return undefined;
    }

    reportFullscreen(modalFullscreenId, true);

    return () => reportFullscreen(modalFullscreenId, false);
  }, [fullscreenActive, modalFullscreenId, opened, reportFullscreen]);

  return {
    backgroundDockWindow,
    docked,
    offDock,
    removeKeepsWindow,
    restoreOwnerEntry,
  };
};
