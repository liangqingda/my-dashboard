/**
 * 弹窗与置物架的关系状态：这一窗是否算「已收录」，以及全屏态要不要上报给置物架条。
 *
 * 页面弹窗打开时，置物架里可能已经有同 id 的条目（之前收过一次），这时它算已收录；
 * 只有这种窗关闭才回架，普通未收录弹窗照常关闭。
 */

import { useCallback, useEffect, useId, useRef } from 'react';

import { useShelfWindowHosted } from '@/shelf/shelf-window/host-context';
import { useShelfOptional } from '@/shelf/hooks/useShelf';
import type { ShelfDescriptor } from '@/shelf/types';

type UseModalShelfStateOptions = {
  /** 本窗的置物架描述 */
  shelf?: ShelfDescriptor;
  /** 置物架里是否已有同 id 条目 */
  canRemove: boolean;
  /** 这一窗是不是某颗图标的窗（点图标打开的架窗）：页面唤起的窗不占图标归属 */
  fromIcon: boolean;
  /** 当前是否处于全屏（CSS / 浏览器都算） */
  fullscreenActive: boolean;
  /** 弹窗是否打开 */
  opened: boolean;
};

/** 返回关闭口径与「是否退成背景层」；全屏态在打开期间同步给置物架 */
export const useModalShelfState = ({
  canRemove,
  shelf,
  fromIcon,
  fullscreenActive,
  opened,
}: UseModalShelfStateOptions) => {
  const shelfContext = useShelfOptional();
  const hostedInShelfWindow = useShelfWindowHosted();
  const fallbackModalId = useId();
  const modalFullscreenId = shelf?.id ?? fallbackModalId;

  /*
   * 页面弹窗只有置物架里确实存在当前这条时才算「已收录」。
   * 置物架窗口（`origin: 'shelf'`）永远算收录：它是某颗图标的窗，窗内翻篇只换内容，
   * 关闭动作（Esc / 遮罩 / 空格 / X）不该跟着内容退回普通关闭口径（`canRemove` 按 `surfaceId` 算）。
   * header 那颗收架按钮是另一档口径：它按「窗里正在显示的那条在不在架里」判（`contentShelved`），
   * 翻到架外内容时该出「加入置物架」。
   */
  const shelved =
    shelf !== undefined && shelf.disabled !== true && canRemove;

  /**
   * 页面弹窗背后的置物架窗口还开着时，这一层退成只读背景：
   * 快捷键与焦点都让给顶层，避免两个 F 同时触发全屏请求。
   * 按「有没有架窗」判，而不是按激活的条目 id —— 架窗翻到别的内容时图标归属会变，
   * 但那一层仍然是顶层。挂在架窗宿主子树里的二层弹窗例外：它是前台架窗自己的上层，
   * 不是浮在架窗背后的页面弹窗。
   */
  const backgroundShelfWindow =
    !hostedInShelfWindow &&
    shelf?.origin === 'page' &&
    shelfContext !== null &&
    shelfContext.windowOwnerId !== null;

  /*
   * 窗开着、内容却翻到置物架外：这一窗此刻不代表任何一颗图标，
   * 图标上叠的是「恢复到它自己那条」的 hover 态（见 `ShelfProvider` 的 `hoverEntryId`）。
   * 空格这时与点窗外那颗图标同口径——装回自己的内容，而不是把窗收起来 / 关掉。
   * 只属于点图标打开的窗：页面里点开接管的窗没有「挂着哪颗图标」这回事，
   * 翻到架外内容就是普通翻篇，空格照它自己的去向走。
   * 引用层（`reference`）不算「翻到架外」：它是叠在窗口内容之上的一层，
   * 空格与关闭同口径收掉这一层，不把窗口内容换成下面那篇。
   */
  const offShelf =
    shelf?.origin === 'shelf' &&
    shelf.reference !== true &&
    fromIcon &&
    shelfContext !== null &&
    !shelfContext.entries.some((entry) => entry.id === shelf.id);

  const shelfRef = useRef(shelf);
  const shelfContextRef = useRef(shelfContext);

  // 事件里读最新值、又不在渲染阶段写 ref：提交后再同步
  useEffect(() => {
    shelfRef.current = shelf;
  }, [shelf]);

  useEffect(() => {
    shelfContextRef.current = shelfContext;
  }, [shelfContext]);

  /** 装回这一窗自己的内容：与点窗外那颗图标同一口径，不收起、不重挂窗实例 */
  const restoreOwnerEntry = useCallback(() => {
    const context = shelfContextRef.current;
    const descriptor = shelfRef.current;

    if (
      context === null ||
      descriptor === undefined ||
      descriptor.origin !== 'shelf'
    ) {
      return;
    }

    context.restore(
      context.windowOwnerId ?? descriptor.surfaceId ?? descriptor.id,
    );
  }, []);

  const reportFullscreen = shelfContext?.reportFullscreen;
  const reportWindowEntry = shelfContext?.reportWindowEntry;

  useEffect(() => {
    if (shelf?.origin !== 'shelf' || !opened || reportWindowEntry === undefined) {
      return undefined;
    }

    reportWindowEntry(shelf.id);

    return () => reportWindowEntry(null);
  }, [shelf?.id, shelf?.origin, opened, reportWindowEntry]);

  useEffect(() => {
    if (reportFullscreen === undefined || !opened || !fullscreenActive) {
      return undefined;
    }

    reportFullscreen(modalFullscreenId, true);

    return () => reportFullscreen(modalFullscreenId, false);
  }, [fullscreenActive, modalFullscreenId, opened, reportFullscreen]);

  return {
    backgroundShelfWindow,
    shelved,
    offShelf,
    restoreOwnerEntry,
  };
};
