/**
 * 置物架窗口的宿主：挂载业务窗口渲染器，并驱动收起 / 换窗的动画。
 *
 * 开窗（第一次从图标出来）不归这里：和页面里打开的弹窗一样由 `FreeModal` 从点击的那颗
 * 图标长出来（同一套 `useModalMotion`），宿主只负责架内换窗的整屏滑动与收起回图标。
 * 取数慢的窗也因此在同一趟动画里骨架换正文，不会「先露一屏终态、再重播一遍」。
 *
 * 同一扇窗在同一个宿主里经历 `opening` 与 `closing`：收起时先改阶段、复用组件实例，
 * 动画结束才卸载。X / Esc 与空格一样收架，只有「移除」走 `dismiss` 淡出。
 * 「收架不卸载」的窗（见 `windows/registry`）收完停在 `parked`：框体藏起来、实例留着。
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ComponentType } from 'react';

import { resolveCloseAnchorRect } from '@/utils/content-anchor';
import { SLIDE_IN_DURATION } from '@/utils/motion-slide';
import type { PointerOrigin } from '@/utils/pointer-origin';

import {
  SHELF_DISMISS_DURATION,
  SHELF_SHRINK_DURATION,
} from '../constants';
import {
  dismissWindow,
  findShelfRoot,
  findShelfSurface,
  clearSurfaceMotion,
  pushWindowIn,
  shrinkWindowToShelf,
  shrinkWindowToPoint,
  slideOffset,
  takeWindowOutgoing,
  waitForFrames,
} from '../utils/shelf-motion';
import type { ShelfSlideDirection } from '../utils/shelf-motion';
import { shelfContentKey } from '../utils/shelf-content';
import { clearShelfOverlay, fadeShelfOverlay, findShelfOverlay } from '../utils/shelf-overlay';
import type { ShelfEntry, ShelfWindowOpenedFrom, ShelfWindowProps } from '../types';
import { keepsInstanceWhenParked } from '../windows/registry';

import { ShelfWindowHostContext } from './host-context';
import {
  ShelfWindowMotionContext,
  ShelfWindowParkedContext,
} from './motion-context';
import { ShelfWindowOpenedFromContext } from './opened-from-context';

/** 已加载好的窗口渲染器 + 它的编排状态 */
export type ShelfWindowSlot = {
  Component: ComponentType<ShelfWindowProps>;
  /** 窗自身的身份：打开 / 换窗时定下，翻篇后不变（React key、根节点 id、开合动画都按它） */
  entry: ShelfEntry;
  /** 当前显示内容对应的条目：翻篇后更新，收起时缩回它的图标 */
  contentEntry: ShelfEntry;
  /** 移除时要从置物架删掉的条目 id（关闭窗口顺手删当前这条） */
  removeId?: string;
  /** 第一次打开从图标中心长大（`genie`），换窗整屏滑动（`slide`），原地换内容不跑动画（`none`） */
  animate: 'genie' | 'slide' | 'none';
  /** 换窗方向：`next` 旧窗向左、新窗从右进，`prev` 反过来 */
  direction?: ShelfSlideDirection;
  /** 当前阶段；`closing` 时动画结束才卸载，`parked` 表示收进置物架但实例留着 */
  phase: 'opening' | 'closing' | 'parked';
  /** 这一份实例里的媒体已经就绪（能直接播）：停泊时图标据此点亮「点开即看」的标记 */
  mediaReady?: boolean;
  /**
   * 这扇窗是被页面里点开接管的，还是点了置物架图标打开的：窗内翻篇口径按它分
   * （见 `ShelfWindowOpenedFrom`）。窗内翻篇 / 装回内容都不改它，重新打开时由那次打开的方式定。
   */
  openedFrom: ShelfWindowOpenedFrom;
  /**
   * 页面唤起那一下的指针来源：关窗落点的兜底——落点先按窗里此刻这一条查页面那一格，
   * 而不是缩进置物架图标。点图标打开的窗没有它，按架口径收进图标。
   */
  anchor?: PointerOrigin | null;
  /** 重装次数：点回自己那颗图标时 +1，让窗口体按条目快照重新挂一次（窗本身不动） */
  revision?: number;
  /**
   * 就地复位次数：点回自己那颗图标、但这一类窗不重挂窗口体时 +1，
   * 窗自己按它把内容装回条目快照（视频靠这条保住解码器，不重读文件）。
   */
  resetSeq?: number;
  /** 收起结束后是否把条目从置物架删掉（关闭为 true，最小化为 false） */
  removeOnExit: boolean;
  /** 退出方式：缩回图标，或按弹窗默认淡出 */
  exit?: 'minimize' | 'dismiss';
};

type ShelfWindowHostProps = {
  /**
   * 这一页整条不画架条（置物架页）：窗收起时没有图标可落，不能空等图标出现，
   * 也不该按「缩回图标」演一程；落点改走页面那一格（见下面的收起分支）。
   */
  barHidden: boolean;
  /** 收起动画结束 */
  onExited: () => void;
  /** 收起动画结束、但这一类窗要保留实例（收进置物架待会儿再点开） */
  onParked: () => void;
  /** 用户关闭当前窗口：由 Provider 决定「先淡出再删条目」 */
  onRequestClose: () => void;
  /** 要渲染的那扇窗 */
  slot: ShelfWindowSlot;
};

const ShelfWindowHost = ({
  barHidden,
  onExited,
  onParked,
  onRequestClose,
  slot,
}: ShelfWindowHostProps) => {
  const {
    Component,
    anchor,
    animate,
    contentEntry,
    direction = 'next',
    entry,
    exit = 'minimize',
    openedFrom,
    phase,
    removeOnExit,
    resetSeq = 0,
    revision = 0,
  } = slot;
  const onExitedRef = useRef(onExited);
  const onParkedRef = useRef(onParked);
  /* 宿主子树内的弹窗都属于前台架窗：二层弹窗不被「退居背景」口径压成只读 */
  const hostedInShelfWindow = true;
  /** 上一次跑开合 effect 时是哪一扇窗（`entry.id` + `revision`）、窗里显示哪一条 */
  const windowKeysRef = useRef<{ content: string; open: string } | null>(null);

  useEffect(() => {
    onExitedRef.current = onExited;
  }, [onExited]);

  useEffect(() => {
    onParkedRef.current = onParked;
  }, [onParked]);

  useLayoutEffect(() => {
    // 收进置物架但保留实例：框体已经隐去，宿主不再摆任何几何
    if (phase === 'parked') {
      return undefined;
    }

    // 从图标长大（genie）交给 `FreeModal` 自己播：这里不动框体、也不等正文
    if (phase === 'opening' && animate === 'genie') {
      return undefined;
    }

    /*
     * 窗里换了一条内容（`contentEntry.id` 变了、窗没换）也会把这条 effect 重跑一遍：
     * 那不该再摆一次滑动起点、再滑进来一次。只有「窗换了」（`entry.id`）或「装回快照」
     * （`revision`）才算新开一扇；只换内容不算。按上一趟的两个键比，别用「播过了」的标记——
     * 那会把 StrictMode 的二次挂载也当成换条，开发时开窗动画直接被吞掉。
     */
    const openKey = `${entry.id}:${revision}`;
    const contentKey = contentEntry.id;
    const previousKeys = windowKeysRef.current;
    const contentOnlyChange =
      previousKeys !== null &&
      previousKeys.open === openKey &&
      previousKeys.content !== contentKey;

    windowKeysRef.current = { content: contentKey, open: openKey };

    if (phase === 'opening' && contentOnlyChange) {
      return undefined;
    }

    const controller = new AbortController();
    const isCancelled = () => controller.signal.aborted;
    const entryId = entry.id;
    /*
     * 收进置物架（不是移除）且这一类窗要保活：动画结束后停在原地，等再次点开。
     * 页面里点开接管的窗（`openedFrom: 'page'`）按页面口径关掉：实例随之卸载，
     * 直接回到页面——那扇窗是从列表唤起的，留着停泊表等于「关完又回到置物架」。
     */
    const parkAfterClosing =
      !removeOnExit &&
      openedFrom === 'shelf' &&
      keepsInstanceWhenParked(entry.kind);

    /*
     * 换窗滑动：新框体先摆到屏外、遮罩直接到位，动画起来之前不露出终态。
     * 框体由弹窗组件渲染，可能晚一两帧才挂，所以找到之后要再补一次。
     */
    const captureSlideFrame = () => {
      const content = findShelfSurface(entryId, 'shelf');

      if (content !== null) {
        content.style.transformOrigin = 'center';
        content.style.transform = `translate3d(${slideOffset(content, direction)}px, 0, 0)`;
      }

      const root = findShelfRoot(entryId, 'shelf');
      const overlay = findShelfOverlay(root);

      if (overlay !== null) {
        // 上一趟收窗的淡出动画可能还以 `fill: both` 压着 opacity 0，先清残留再摆到原样
        clearShelfOverlay(root);
        overlay.style.opacity = '1';
      }
    };

    /*
     * 就地复位（`animate: 'none'`）不是开窗：框体本来就摆好了，绝不能写滑动起点。
     * 起点是同步写上去的内联 `transform`，而这条分支下面立刻 return，没人会来剥它——
     * 写上去的结果就是窗被推出屏幕左侧、只剩一条缝。
     */
    const resetsInPlace = phase === 'opening' && animate === 'none';

    /*
     * 换窗的旧窗离场层：点击那一刻由 Provider 造好并停在原地，这里接手——
     * 和新窗摆到起点之后一起播，两块同一条时间轴，新窗压着旧窗把它推出去。
     */
    const outgoing =
      phase === 'opening' && animate === 'slide'
        ? takeWindowOutgoing()
        : null;

    if (phase === 'opening' && !resetsInPlace) {
      captureSlideFrame();
    }

    /*
     * 兜底：滑动起点同样是「写上去就完事」的内联几何。动画没跑起来（页面在后台被冻结、
     * rAF 停了，`finished` 永不 settle）它就永远挂着。到点无条件剥掉——宁可没动画，
     * 也不能把框体停在起手几何上。收起侧不兜底：那一下剥回原样会先在藏起前闪一帧终态。
     */
    const motionWatchdog =
      phase !== 'opening' || resetsInPlace
        ? null
        : window.setTimeout(() => {
            const content = findShelfSurface(entryId, 'shelf');

            if (content !== null) {
              clearSurfaceMotion(content);
            }
          }, SLIDE_IN_DURATION * 2 + 200);

    const run = async () => {
      // 窗已经开着、只是把内容换回它自己那条：不动几何，把上一趟收起留下的终态剥掉就结束
      if (resetsInPlace) {
        const content = findShelfSurface(entryId, 'shelf');

        if (content !== null) {
          clearSurfaceMotion(content);
        }

        return;
      }

      const content = await waitForFrames(() =>
        findShelfSurface(entryId, 'shelf'),
      );

      if (content === null) {
        outgoing?.remove();

        if (phase === 'closing') {
          onExitedRef.current();
        }

        return;
      }

      if (isCancelled()) {
        outgoing?.remove();

        return;
      }

      const root = findShelfRoot(entryId, 'shelf');

      if (phase === 'opening') {
        // 复用 / 重新展开的壳上可能挂着上一趟收起的残留终态：滑入前先剥干净，别让旧缩放压着新框体
        clearSurfaceMotion(content);
        captureSlideFrame();
        await pushWindowIn(content, outgoing, direction);

        return;
      }

      // 上一条动画可能还在跑：取消，别让两条动画抢同一个 transform
      content.getAnimations().forEach((animation) => animation.cancel());
      content.style.pointerEvents = 'none';

      if (exit === 'dismiss') {
        /*
         * 页面里接管的窗：没换过篇就精确缩回**点下去的那一点**（原来是按钮就还是按钮）；
         * 窗里翻过篇再关，才按「现在这一条」现查页面上那一格——缩回最初点的那一格是错的。
         * 那一格查不到时仍退回打开点。
         */
        const switched = contentEntry.id !== entry.id;
        const anchorRect = resolveCloseAnchorRect(
          anchor ?? null,
          switched ? shelfContentKey(contentEntry.id) : undefined,
        );

        // 页面里点开的窗：缩回列表上那颗瓦片 / 点击处，与页面弹窗同一趟回落
        if (anchorRect !== null) {
          fadeShelfOverlay(root, 'out', SHELF_SHRINK_DURATION);
          await shrinkWindowToPoint(content, anchorRect);
        } else {
          fadeShelfOverlay(root, 'out', SHELF_DISMISS_DURATION);
          await dismissWindow(content);
        }
      } else {
        fadeShelfOverlay(root, 'out', SHELF_SHRINK_DURATION);

        /*
         * 收起落点：
         * - 架条露着：缩回这一条的图标（等它真露出来再量，见 `shrinkWindowToShelf`）；
         * - 架条整条不在这页（置物架页）：没有图标可落，也不空等它出现——这一条在页面上就是
         *   那一格瓦片，按内容键现查它此刻的位置缩回去（窗里翻过篇的落点也跟着当前这条走）；
         * - 连那一格都查不到（没标 / 滚走了）：退回原地淡出，别让窗停在原地等关。
         */
        const landed = barHidden
          ? false
          : await shrinkWindowToShelf(content, contentEntry.id);

        if (!landed) {
          const anchorRect = barHidden
            ? resolveCloseAnchorRect(null, shelfContentKey(contentEntry.id))
            : null;

          if (anchorRect === null) {
            await dismissWindow(content);
          } else {
            await shrinkWindowToPoint(content, anchorRect);
          }
        }
      }

      if (!isCancelled()) {
        if (parkAfterClosing) {
          onParkedRef.current();

          return;
        }

        onExitedRef.current();
      }
    };

    void run();

    return () => {
      controller.abort();

      if (motionWatchdog !== null) {
        window.clearTimeout(motionWatchdog);
      }
    };
  }, [
    anchor,
    animate,
    barHidden,
    contentEntry.id,
    direction,
    entry.id,
    entry.kind,
    exit,
    openedFrom,
    phase,
    removeOnExit,
    revision,
  ]);

  /*
   * `revision` 变一次就重挂一次窗口体：点回自己那颗图标时把内容装回条目快照；
   * 视频这类靠 `resetSeq` 就地复位，`revision` 不动，解码器与已解出的元数据都留在原地
   */
  return (
    <ShelfWindowMotionContext.Provider value={animate === 'genie' ? 'self' : 'host'}>
      <ShelfWindowParkedContext.Provider value={phase === 'parked'}>
        <ShelfWindowOpenedFromContext.Provider value={slot.openedFrom}>
          <ShelfWindowHostContext.Provider value={hostedInShelfWindow}>
            <Component
              entry={entry}
              key={`${entry.id}#${revision}`}
              onRequestClose={onRequestClose}
              resetSeq={resetSeq}
            />
          </ShelfWindowHostContext.Provider>
        </ShelfWindowOpenedFromContext.Provider>
      </ShelfWindowParkedContext.Provider>
    </ShelfWindowMotionContext.Provider>
  );
};

export default ShelfWindowHost;
