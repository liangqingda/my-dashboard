/**
 * 从置物架图标恢复（或切回）一扇窗口：
 * - 窗里正显示这一条内容：再点它的图标就是收回置物架；
 * - 窗挂在这颗图标上、只是内容被翻到置物架外了：装回这条的快照，不收起；
 * - 其它条目：不先回架再出来，按置物架顺序整屏滑动切过去。
 *
 * 同一内容只留一扇：页面里那扇还开着时，架窗接管这一条之前先把它就地收掉
 * （`dismiss`，不跑飞入）——两扇同 id 同时挂着，动画会量到遮罩下面那扇上去。
 */

import type { MutableRefObject } from 'react';

import type { PointerOrigin } from '@/utils/pointer-origin';

import type { UseShelfModalStackResult } from '../hooks/useShelfModalStack';
import type { ShelfWindowSlot } from '../shelf-window';
import { loadShelfWindow } from '../windows/registry';
import type { ShelfEntry, ShelfWindowOpenedFrom } from '../types';
import type { ShelfSlideDirection } from '../utils/shelf-motion';
import { closeExitOf } from '../utils/shelf-exit';

type RestoreShelfWindowOptions = {
  activateEntry: (
    entry: ShelfEntry,
    Component: ShelfWindowSlot['Component'],
    openedFrom: ShelfWindowOpenedFrom,
    anchor: PointerOrigin | null,
    inPlace?: boolean,
    direction?: ShelfSlideDirection,
  ) => void;
  beginClosing: (
    slot: ShelfWindowSlot,
    removeOnExit: boolean,
    exit: 'minimize' | 'dismiss',
  ) => void;
  /** 窗里正在显示的那条内容 id（翻篇后会变，没有就是 null） */
  contentIdRef: MutableRefObject<string | null>;
  /** 前后翻篇明说的方向：首尾贯穿按它播，不按条目先后猜；点图标不传 */
  direction?: ShelfSlideDirection;
  entriesRef: MutableRefObject<ShelfEntry[]>;
  id: string;
  modalStack: UseShelfModalStackResult['modalStack'];
  /** 这一次打开的方式：页面点开接管 / 点图标（只定窗内翻篇切哪份列表） */
  openedFrom: ShelfWindowOpenedFrom;
  /** 页面唤起时那一下的指针来源：没换过篇就是关窗落点，换过篇才拿它当兜底；点图标打开的窗传 null */
  anchor: PointerOrigin | null;
  /** 把窗重新装回某一条的快照（不收起）；`openedFrom` 不传沿用这一窗原来的唤起方式 */
  resetContent: (entry: ShelfEntry, openedFrom?: ShelfWindowOpenedFrom) => void;
  /** 这扇窗现在挂着的图标 id（窗内翻到置物架里另一条时会改挂） */
  ownerIdRef: MutableRefObject<string | null>;
  /** 本次恢复的序号：后续恢复会把旧序号顶掉 */
  seq: number;
  currentSeq: () => number;
  /** 已有架窗之间换内容时原地切换（全屏中不跑整屏滑动） */
  switchInPlace: boolean;
  windowRef: MutableRefObject<ShelfWindowSlot | null>;
};

export const restoreShelfWindow = ({
  activateEntry,
  anchor,
  beginClosing,
  contentIdRef,
  direction,
  entriesRef,
  id,
  modalStack,
  openedFrom,
  ownerIdRef,
  resetContent,
  currentSeq,
  seq,
  switchInPlace,
  windowRef,
}: RestoreShelfWindowOptions): void => {
  const entry = entriesRef.current.find((candidate) => candidate.id === id);

  if (entry === undefined) {
    return;
  }

  const { current } = windowRef;

  /** 页面里开着的那一扇（同内容才可能同 id） */
  const pageModal = modalStack.current.find(
    (candidate) => candidate.id === id && candidate.origin === 'page',
  );
  /** 架窗自己那一扇（同内容才可能同 id） */
  const shelfWindowModal = modalStack.current.find(
    (candidate) => candidate.id === id && candidate.origin === 'shelf',
  );

  /**
   * 这一条马上要由架窗显示：页面里那扇同内容的弹窗先就地收掉。
   * 不收的话同一内容两扇同屏——宿主会量到页面那扇的框体，滑动动画作用在遮罩下面那扇上，
   * 真正的架窗停在起手几何上不动（用户看到的就是「切过去没有动画」）。
   * 不走 `minimize`：那一趟会从页面弹窗飞一颗图标出来，而这一条本来就已经在架里了。
   * 每次现查登记：走到这一步可能已经隔了一趟异步加载，用户中途把那扇关了就什么都不做。
   */
  const handOverToWindow = () => {
    modalStack.current
      .find((candidate) => candidate.id === id && candidate.origin === 'page')
      ?.dismiss();
  };

  if (current === null) {
    /*
     * 页面里的同一扇弹窗已经开着（条目在置物架里所以图标是激活的）：
     * 再点图标就是把它收回置物架，不能又装一扇置物架窗口出来。
     */
    if (pageModal !== undefined) {
      pageModal.minimize();

      return;
    }
  }

  if (current !== null) {
    if (current.phase === 'closing') {
      return;
    }

    // 窗里正显示这一条：点它的图标就是把这一窗收回置物架
    if (contentIdRef.current === id) {
      // 走登记的收起动作：翻篇后的最新快照只有这一窗的描述符知道
      if (shelfWindowModal !== undefined) {
        shelfWindowModal.minimize();
      } else {
        /* 没登记收起动作时按这一窗怎么唤起的收场：页面唤起的按页面口径关掉，别收进停泊表 */
        beginClosing(
          current,
          false,
          closeExitOf(current.openedFrom),
        );
      }

      return;
    }

    /*
     * 窗挂在这颗图标上、内容却翻到了置物架外：点它就是「装回我的弹窗」，
     * 不能收起——收起会让它看起来像这一条自己开着。
     * 窗自己那条（打开它的图标）同理：内容翻到别的条目去了，点它也是装回快照，
     * 不滑切——窗的根节点就是这一条，滑切只会原地换状态、画面还停在新内容上。
     * 页面里点开接管的窗不是任何图标的窗：点图标就是「从架打开这一条」，
     * 装回内容的同时把归属切回架口径（窗内翻篇从此切架条目）。
     */
    if (ownerIdRef.current === id || current.entry.id === id) {
      handOverToWindow();
      resetContent(entry, current.openedFrom === 'page' ? 'shelf' : undefined);

      return;
    }
  }

  /*
   * 空场开窗按普通尺寸：旧页面弹窗若还占着浏览器整屏，先退出，
   * 避免新窗挂载时误判成全屏、两边同时请求 Fullscreen API。
   * 已有架窗之间的换窗不在这里退：整屏会话交给谁由 `useShelfWindowRestore` 判，
   * 目标也是图片 / 视频时整屏要跟着新窗走。
   */
  if (current === null && document.fullscreenElement !== null) {
    void document.exitFullscreen().catch(() => undefined);
  }

  void loadShelfWindow(entry.kind).then((Component) => {
    if (currentSeq() !== seq) {
      return;
    }

    // 组件真到了才收页面那扇：加载失败时不能再把用户眼前这扇弹窗也收走
    handOverToWindow();
    activateEntry(entry, Component, openedFrom, anchor, switchInPlace, direction);
  });
};
