/**
 * 弹窗的「收起到程序坞」动作与弹窗登记。
 *
 * 登记只服务点图标恢复：同一内容已开着页面弹窗时，点图标要收回这一扇，而不是再装一扇坞窗。
 * 切程序坞的键位（单键 `m`）与 header 横线在 `FreeModal` 里共用一份动作，不在这里登记。
 *
 * 收起这个动作必须对页面弹窗与程序坞自己恢复出来的窗口是同一套：
 * - 页面弹窗收起后要关掉页面状态（origin = page），否则再打开时宿主状态会打架；
 * - 程序坞窗口收起只是回到图标（origin = dock），页面状态本来就没有，不能再关。
 * 差异只在 `origin` 一处，其余（量框体、交给 Provider 编排动画）两条路径共用。
 */

import { useCallback, useEffect, useRef } from 'react';

import { useDockOptional } from '@/dock/hooks/useDock';
import type { DockDescriptor, DockEntryDraft } from '@/dock/types';
import { findDockSurface } from '@/dock/utils/dock-motion';

type UseDockMinimizeOptions = {
  /** 本窗的程序坞描述；不传则这颗按钮不渲染 */
  dock?: DockDescriptor;
  /** 页面弹窗收起后要执行的关闭动作 */
  onClose: () => void;
  /** 收起动画开始前先做（如退出整屏 / 网页全屏），完成后才量落点 */
  beforeMinimize?: () => Promise<void> | void;
  /** 页面弹窗收起时改走它（保留页面状态）；不传则走 onClose */
  onMinimize?: () => void;
  /** 弹窗是否开着 */
  opened: boolean;
};

/** 返回最小化动作；`canMinimize` 决定 header 上画不画那颗按钮 */
export const useDockMinimize = ({
  beforeMinimize,
  dock,
  onClose,
  onMinimize,
  opened,
}: UseDockMinimizeOptions) => {
  const dockContext = useDockOptional();
  const dockContextRef = useRef(dockContext);
  const dockRef = useRef(dock);
  const onCloseRef = useRef(onClose);
  const onMinimizeRef = useRef(onMinimize);
  const beforeMinimizeRef = useRef(beforeMinimize);
  const dockId = dock?.id;
  const dockDisabled = dock?.disabled;

  // 事件里读最新值、又不在渲染阶段写 ref：提交后再同步
  useEffect(() => {
    dockContextRef.current = dockContext;
  }, [dockContext]);

  useEffect(() => {
    dockRef.current = dock;
  }, [dock]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    onMinimizeRef.current = onMinimize;
  }, [onMinimize]);

  useEffect(() => {
    beforeMinimizeRef.current = beforeMinimize;
  }, [beforeMinimize]);

  const minimize = useCallback(() => {
    const descriptor = dockRef.current;
    const context = dockContextRef.current;

    if (
      descriptor === undefined ||
      descriptor.disabled === true ||
      context === null
    ) {
      return;
    }

    const proceed = () => {
      // 程序坞窗口的根节点按 surfaceId 找（翻篇后它与当前内容的条目 id 已经不同）
      const accepted = context.minimize(
        descriptor,
        findDockSurface(
          descriptor.surfaceId ?? descriptor.id,
          descriptor.origin,
        ),
      );

      /*
       * 该类格位满拒收时（视频这类占一份停泊保活）窗必须留在原地：先关窗再提示「没收进去」，
       * 用户看到的就是一次性丢了一扇窗，而不是「最多 N 个视频」。
       */
      if (!accepted) {
        return;
      }

      if (descriptor.origin !== 'dock') {
        (onMinimizeRef.current ?? onCloseRef.current)();
      }
    };

    if (beforeMinimizeRef.current === undefined) {
      proceed();

      return;
    }

    // 全屏退出是异步的；先退出再量程序坞落点，避免按全屏时的几何位置飞
    void Promise.resolve()
      .then(() => beforeMinimizeRef.current?.())
      .catch(() => undefined)
      .then(proceed);
  }, []);

  /**
   * 只把这一窗收进程序坞、**不关窗**：header 那颗收坞按钮（与单键 `M`）走这里，没有别的档位。
   * 条目先有、图标先长出来，页面弹窗留在原地继续用；之后要不要收起仍由用户决定。
   *
   * 程序坞窗口翻到坞外内容时同样走这里：加条目的是**窗里正在显示的那一条**，窗仍挂在原来的图标上
   * （归属不改挂，见 `src/dock/README.md`）。
   *
   * 不跑飞入动画（`sourceEl` 传 null）：窗还开着，从窗口飞一颗图标出去会像窗被收走了。
   * 满员拒收时返回 false，提示由 Provider 发；调用方不要接着关窗。
   */
  const collect = useCallback((): boolean => {
    const descriptor = dockRef.current;
    const context = dockContextRef.current;

    if (
      descriptor === undefined ||
      descriptor.disabled === true ||
      context === null
    ) {
      return false;
    }

    // 描述符是条目草稿的超集（多 origin / disabled / surfaceId），这里只交出可序列化的那几项
    const draft: DockEntryDraft = descriptor;

    return context.collect(draft, null);
  }, []);

  /**
   * 同一内容改由程序坞窗口显示时把这一扇就地收掉：**不飞入图标、不动条目**。
   * 页面弹窗此刻压在坞窗层下面，跑一趟飞入反而会从遮罩上飞出去；
   * 只收页面弹窗（`origin = page`），坞窗自己没有这一说。
   */
  const dismiss = useCallback(() => {
    const descriptor = dockRef.current;

    if (descriptor === undefined || descriptor.origin === 'dock') {
      return;
    }

    (onMinimizeRef.current ?? onCloseRef.current)();
  }, []);

  /**
   * 条目已经在坞里时刷新它，但**不跑到图标去**：关闭的落点仍归窗口自己（打开点，换过篇按现在这一条），
   * 飞到图标只属于 header 那颗「收起到程序坞」按钮。`sourceEl` 传 null 就是「不飞」。
   */
  const refreshEntry = useCallback(() => {
    const descriptor = dockRef.current;
    const context = dockContextRef.current;

    if (
      descriptor === undefined ||
      descriptor.disabled === true ||
      context === null
    ) {
      return;
    }

    context.minimize(descriptor, null);
  }, []);

  useEffect(() => {
    const context = dockContextRef.current;

    if (
      !opened ||
      dockId === undefined ||
      dockDisabled === true ||
      context === null
    ) {
      return undefined;
    }

    return context.registerModal({
      dismiss,
      id: dockId,
      minimize,
      // 二层弹窗带上宿主窗的 id：点宿主窗图标时先收这一层，窗不跟着收起
      nestedIn: dock?.nestedIn,
      origin: dock?.origin ?? 'page',
    });
  }, [
    dismiss,
    dock?.nestedIn,
    dock?.origin,
    dockDisabled,
    dockId,
    minimize,
    opened,
  ]);

  /*
   * 已收录：页面弹窗看内容那条，程序坞窗口看它挂着的图标那条（`windowOwnerId`，
   * 窗内翻到别的内容也仍算收录），否则 Esc / 遮罩 / 空格会退回「关闭」口径，和图标状态对不上。
   * 这一档只管**关闭口径**，header 那颗收坞按钮另按 `contentDocked` 判。
   */
  const canRemove =
    dock !== undefined &&
    dockContext !== null &&
    dockContext.entries.some(
      (entry) =>
        entry.id ===
        (dock.origin === 'dock'
          ? dockContext.windowOwnerId ?? dock.surfaceId ?? dock.id
          : dock.id),
    );

  /*
   * 窗里**正在显示的那一条**是否已经在坞里（口径固定按描述符 `id`，与它挂在哪颗图标上无关）：
   * header 那颗收坞按钮按它出「加入程序坞」还是「最小化到程序坞」——程序坞窗口翻到坞外内容时，
   * 这一条还没收录，按钮就该是「加入」而不是把窗收回原来的图标。
   */
  const contentDocked =
    dock !== undefined &&
    dockContext !== null &&
    dockContext.entries.some((entry) => entry.id === dock.id);

  /**
   * header 横线移除的是这一窗挂着的图标（程序坞窗口），页面弹窗移除当前内容那条。
   *
   * 坞窗这一下**连窗一起关掉**：摘掉的是它挂着的那颗（也就是眼前这条），接下来没有内容可显示，
   * 按坞里顺序切到下一项等于替用户决定「换一条接着看」（见 `src/dock/README.md`）。
   * 页面弹窗只摘图标、窗留在原地继续用。
   */
  const remove = useCallback(() => {
    const descriptor = dockRef.current;
    const context = dockContextRef.current;

    if (descriptor === undefined || context === null) {
      return;
    }

    if (descriptor.origin === 'dock') {
      context.removeWindowEntry(
        context.windowOwnerId ?? descriptor.surfaceId ?? descriptor.id,
      );

      return;
    }

    context.remove(descriptor.id);
  }, []);

  /*
   * 引用层（坞窗里临时看另一篇）不画收坞按钮、`M` 也不动作：
   * 它不是这条窗口的内容，收录它的只有「回到下面那篇」这一步，见 `src/dock/README.md`。
   * 关闭口径仍按已收录走（`canRemove`），Esc / 遮罩 / 空格才收得掉这一层。
   */
  const isReference = dock?.reference === true;

  return {
    canMinimize: dock !== undefined && dockContext !== null && !isReference,
    canRemove,
    collect,
    contentDocked,
    minimize,
    refreshEntry,
    remove,
  };
};
