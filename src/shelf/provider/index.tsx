/** 置物架应用级容器：条目存储、窗口控制器与弹窗登记栈；挂在 App 层，切页 / 刷新仍在 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import ShelfArrow from '../shelf-arrow';
import ShelfBar from '../shelf-bar';
import ShelfWindowHost from '../shelf-window';
import { SHELF_ENTRIES_STORAGE_KEY, SHELF_OPEN_STORAGE_KEY } from '../constants';
import { ShelfContext } from '../context';
import { useShelfBarHidden } from '../hooks/useShelfBarHidden';
import { useShelfFullscreen } from '../hooks/useShelfFullscreen';
import { useShelfModalStack } from '../hooks/useShelfModalStack';
import {
  shelfEntryIdsOfDeletedContent,
  withoutDeletedMediaItem,
} from '../utils/shelf-deletion';
import { isSameShelvedNote } from '../utils/shelf-content';
import { SHELF_ENTRIES_CODEC } from '../utils/shelf-entries';
import { notifyShelfPersistFailed } from '../utils/shelf-notice';
import { prefetchShelfWindows } from '../windows/registry';
import type {
  ShelfContextValue,
  ShelfDeletedContent,
  ShelfEntry,
  ShelfMediaDeletion,
} from '../types';

import { useShelfWindowController } from './hooks/useShelfWindowController';

const ShelfProvider = ({ children }: { children: ReactNode }) => {
  /**
   * 置物架页不画架条（页面本身就在铺架里的条目）：
   * 架条与那枚箭头整个不渲染，快捷键 `J` 也不改开合态——否则改的是一份看不见的状态。
   */
  const shelfBarHidden = useShelfBarHidden();
  const [entries, setStoredEntries] = useStoredState(
    SHELF_ENTRIES_STORAGE_KEY,
    SHELF_ENTRIES_CODEC,
  );
  /** 置物架条展开态：架条只按它渲染，快捷键 / 收进新窗口改这一份并落存储；进全屏的临时收起 / 恢复走 setShelfOpenLocal，不落存储 */
  const [shelfOpen, setShelfOpen, setShelfOpenLocal] = useStoredState(
    SHELF_OPEN_STORAGE_KEY,
    FLAG_CODEC,
  );
  /**
   * 当前这扇架窗的铺满会话（不写存储）：窗内换内容时跟着新内容走，
   * 收起 / 关窗 / 重新打开回到非全屏。CSS 铺满与浏览器整屏都算。
   */
  const [windowFullscreen, setWindowFullscreenState] = useState(false);
  const windowFullscreenRef = useRef(false);

  const setWindowFullscreen = useCallback((active: boolean) => {
    windowFullscreenRef.current = active;
    setWindowFullscreenState(active);
  }, []);
  /** 最近一次媒体删除（带序号）：开着的架窗按它把自己列表里的这一条去掉 */
  const [deletedMedia, setDeletedMedia] = useState<ShelfMediaDeletion | null>(null);
  const { fullscreenCount, nativeFullscreen, reportFullscreen } =
    useShelfFullscreen();
  const { activeEntryId: modalEntryId, modalStack, registerModal } =
    useShelfModalStack(entries);

  const entriesRef = useRef(entries);

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  /*
   * 架里已有的窗先把渲染器预取下来：恢复时只剩挂载与取数，不再等模块下载。
   * 收进架那一刻也会走到这里（条目变了就补一次），下次点开同样是热的。
   */
  useEffect(() => {
    prefetchShelfWindows(entries.map((entry) => entry.kind));
  }, [entries]);

  /*
   * 每次改条目都整份写一遍存储：写不进去时本轮仍按内存里的列表走，
   * 但不能让它悄悄变成「刷新后全没了」——当场提示一句。
   */
  const writeEntries = (next: ShelfEntry[]) => {
    entriesRef.current = next;

    if (!setStoredEntries(next)) {
      notifyShelfPersistFailed();
    }
  };

  /** 进全屏前的展开态：退出后要恢复，而不是把置物架一直收着 */
  const fullscreenRef = useRef(false);
  const openBeforeFullscreenRef = useRef(false);
  /**
   * 这一扇架窗开着期间铺满过没有：整屏里按 `Esc` 是浏览器先退全屏、再按关窗口径收场，
   * 到真正关窗时 `windowFullscreen` 已经翻假；凭这一位仍认得出「这扇窗是从全屏里关掉的」。
   */
  const windowHadFullscreenRef = useRef(false);
  /** 上一次记过铺满的那扇窗是谁：换窗口时铺满记录重新算 */
  const openedWindowIdRef = useRef<string | null>(null);

  /**
   * 这一扇架窗收没了（`X` 关闭、Esc / 遮罩 / 空格，或收进置物架），且它开着的这段时间铺满过：
   * 先退出整屏（全屏里架条本该藏着，不退就既看不到架条、也回不到普通尺寸），
   * 再把架条**当场**展开并写进恢复位——关掉一扇全屏窗之后，用户要的是架里那些图标，
   * 不该退回进全屏前的收起态（全屏里用 `J` 收起过也一样）。
   * 直接展开而不只靠全屏 effect：那一趟退出可能早于关窗（Esc、预览自己先退整屏）已经跑完。
   */
  const handleWindowClosed = useCallback((wasFullscreen: boolean) => {
    if (!wasFullscreen && !windowHadFullscreenRef.current) {
      return;
    }

    openBeforeFullscreenRef.current = true;
    setShelfOpen(true);

    if (document.fullscreenElement !== null) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, [setShelfOpen]);

  const {
    activeEntryId: windowActiveEntryId,
    clear,
    collect,
    finishClosing,
    minimize,
    openIfShelved,
    parkWindow,
    parkedSlots,
    receivingArrive,
    receivingIds,
    receivingShrink,
    remove,
    reportMediaReady,
    reportWindowEntry,
    requestCloseWindow,
    restore,
    stepWindow,
    windowEntryId,
    windowEntryIdRef,
    windowOwnerId,
    windowSlot,
  } = useShelfWindowController({
    entries,
    entriesRef,
    modalStack,
    onWindowClosed: handleWindowClosed,
    setWindowFullscreen,
    windowFullscreenRef,
    writeEntries,
  });

  /*
   * 架窗自己的全屏上报：除了记进 `fullscreenCount`（架条减淡 / 收起），
   * 还要写这一扇窗的铺满会话——只有当前这一条的上报算数，
   * 页面弹窗、架窗里点开的二层弹层上报的是它们自己的全屏，不能改这一扇的口径。
   */
  const reportShelfFullscreen = useCallback(
    (id: string, active: boolean) => {
      reportFullscreen(id, active);

      if (windowEntryIdRef.current !== null && id === windowEntryIdRef.current) {
        setWindowFullscreen(active);
      }
    },
    [reportFullscreen, setWindowFullscreen, windowEntryIdRef],
  );

  /*
   * 不是每一种虚位都值得把架条顶出来：
   * - 收进新条目（截图 / 页面弹窗收进架）：要先看得见虚位，下一帧自动展开，收进期间
   *   （`data-instant`）只留透明度过渡，位移不过渡，虚位先稳稳落在最终位置，再让克隆飞过去；
   * - 窗缩回图标（关闭 / 收进置物架）：**只有全屏里才展开**——先把架条露出来、顺手退出整屏，
   *   收起动画才有去处；非全屏时架条收着就收着，收起动画退回原地淡出（见 `ShelfWindowHost`），
   *   不能为了这个落点把用户收起的架条顶出来。
   * 架里一条都没有时整条按 0 透明度藏着（见 `index.scss` 的 `data-empty`）：
   * 第一个条目到达、收起态展开时从 0 淡到 1，不在最终位置「啪」地出现。
   * 延后一帧是为了不把「渲染中同步改状态」当成一条连锁更新。
   */
  useEffect(() => {
    if (receivingIds.length === 0) {
      return undefined;
    }

    const insideFullscreen =
      windowFullscreen || fullscreenCount > 0 || nativeFullscreen;
    /** 全屏里关这一扇窗：这一窗开着的这段时间铺满过，收起动画要落在图标上，架条得先出来 */
    const closingFullscreenWindow =
      receivingShrink && (insideFullscreen || windowHadFullscreenRef.current);

    if (!receivingArrive && !closingFullscreenWindow) {
      return undefined;
    }

    /* 整屏里架条本来藏着，不走开架条前缀那句话：退出整屏，动画才是落在普通尺寸的架条上 */
    if (closingFullscreenWindow && document.fullscreenElement !== null) {
      void document.exitFullscreen().catch(() => undefined);
    }

    const frame = window.requestAnimationFrame(() => setShelfOpen(true));

    return () => window.cancelAnimationFrame(frame);
  }, [
    fullscreenCount,
    nativeFullscreen,
    receivingArrive,
    receivingIds.length,
    receivingShrink,
    setShelfOpen,
    windowFullscreen,
  ]);

  /*
   * 这一扇窗开着期间铺满过没有：一铺满就记下，窗收没了才清。
   * 关窗的收场要看它——整屏里按 `Esc` 时浏览器先退全屏，等真关窗那一下
   * `windowFullscreen` 已经翻假，只按「此刻铺满」判会漏掉这一趟。
   * 换了另一扇窗（架内切条）时重新算，不把上一扇的铺满记到新的这扇头上。
   */
  useEffect(() => {
    const windowId = windowSlot?.entry.id ?? null;

    if (windowId !== openedWindowIdRef.current) {
      openedWindowIdRef.current = windowId;
      windowHadFullscreenRef.current = windowFullscreen;

      return;
    }

    if (windowId !== null && windowFullscreen) {
      windowHadFullscreenRef.current = true;
    }
  }, [windowFullscreen, windowSlot]);

  /*
   * 进入全屏先收起置物架，退出时恢复进全屏前的展开态。
   * 原生全屏也算：虽然图片 / 视频预览会把浏览器全屏上报进 `fullscreenCount`，
   * 但别的入口直接进原生全屏时也得先收起，不能只靠减淡。
   * 这一趟收起 / 恢复只改本轮界面、不落存储：它是全屏会话的临时让位，不是用户改了偏好；
   * 落了存储，刷新（全屏随页面卸载 / 浏览器退出）回来就会按临时收起态渲染，进全屏前的展开态丢了。
   * 全屏期间用户手动开合（快捷键 `J`）以最后一次为准：`toggleShelfOpen` 会把那个值写进恢复位，
   * 退出全屏不会再把它按回进全屏前的样子。
   * 全屏里关掉这一扇窗时恢复位已被 `handleWindowClosed` 改成「展开」，退出后架条照样出来。
   * **layout effect**：架条显隐就是架窗非全屏档位的判据（`useShelfBarShown` → 铺满 / 居中）。
   * 放到被动 effect 里，退出全屏会先画一帧「架条还没回来、窗按居中旧档摆」，下一帧才跳成铺满档——
   * 那一跳就是切换全屏时的那一下闪。这一趟要落在同一次绘制里。
   */
  useLayoutEffect(() => {
    const inside = windowFullscreen || fullscreenCount > 0 || nativeFullscreen;

    if (inside && !fullscreenRef.current) {
      openBeforeFullscreenRef.current = shelfOpen;
      setShelfOpenLocal(false);
    } else if (!inside && fullscreenRef.current) {
      setShelfOpenLocal(openBeforeFullscreenRef.current);
    }

    fullscreenRef.current = inside;
  }, [shelfOpen, fullscreenCount, nativeFullscreen, setShelfOpenLocal, windowFullscreen]);

  /**
   * 开合置物架条：右下角开关与全站快捷键 `J` 共用。
   * 架里一条都没有时没有可展开的条目，置物架页整条不画，两种情况都返回 `false`
   * 让快捷键放行、不写存储。
   */
  const toggleShelfOpen = useCallback((): boolean => {
    if (shelfBarHidden || entriesRef.current.length === 0) {
      return false;
    }

    const next = !shelfOpen;

    if (fullscreenCount > 0 || nativeFullscreen || windowFullscreen) {
      openBeforeFullscreenRef.current = next;
    }

    setShelfOpen(next);

    return true;
  }, [
    shelfBarHidden,
    shelfOpen,
    fullscreenCount,
    nativeFullscreen,
    setShelfOpen,
    windowFullscreen,
  ]);

  /*
   * 页面里浮着的同一扇弹窗也算激活：没有置物架窗口时落到弹窗登记栈；
   * 有窗口时看窗口当前条目，**点图标打开的**窗翻到置物架外的一条内容时退成窗挂着的那颗图标——
   * 窗还挂在它这儿，只是内容暂时不是它的。页面里点开接管的窗不属于任何图标（`openedFrom: 'page'`），
   * 翻到架外内容时哪颗都不亮。
   */
  const iconOwned = windowSlot?.openedFrom === 'shelf';
  /**
   * 窗里正显示的这条在架里是哪一格：先按 id 认（窗自己上报的那份）；
   * 认不到再按「同一篇」认一次——老条目的 id 是按标题拼的，窗上报的是带相对路径的那份，
   * 只按 id 比会让图标既不长亮标记、又误落到「翻到架外」的 hover 态。
   */
  const contentEntry = windowSlot?.contentEntry ?? null;
  const shelvedContentId =
    windowActiveEntryId ??
    (contentEntry?.kind === 'markdown-preview'
      ? (entries.find((entry) => isSameShelvedNote(entry, contentEntry.snapshot))
          ?.id ?? null)
      : null);
  const activeEntryId =
    windowSlot === null
      ? modalEntryId
      : shelvedContentId ?? (iconOwned ? windowOwnerId : null);
  /*
   * 窗里翻到一条置物架里没有的内容：窗挂着的那颗图标在激活之上再叠一层 hover 态
   * （放大 + 图标阴影 + 「点击恢复」的 tip），提示点它能装回自己的内容；
   * 翻到的内容本身在置物架时不算，那时它自己那颗图标是亮实心主标记。
   * 同样只属于点图标打开的窗：页面唤起的窗没有「挂着哪颗图标」这回事。
   */
  const hoverEntryId =
    iconOwned && windowEntryId !== null && shelvedContentId === null
      ? windowOwnerId
      : null;

  /*
   * 停着的窗只是藏着：条目被移出置物架后没有图标可点，这里按条目直接不渲染（实例随之卸载），
   * 不靠 effect 改状态。
   */
  const liveParked = parkedSlots
    .map(({ slot }) => slot)
    .filter(
      (slot) =>
        slot.entry.id !== windowSlot?.entry.id &&
        entries.some((entry) => entry.id === slot.entry.id),
    );

  /*
   * 宿主按条目各挂一份：开着的排最后，停着的都藏着。key 就是条目 id，
   * 「停着 ↔ 开着」只在数组里换个位置，React 按 key 留住实例，视频不重建。
   * 停泊不算「开着」——`activeEntryId` / `hoverEntryId` 仍按 `windowSlot` 判，图标不亮。
   */
  const hostSlots = windowSlot === null ? liveParked : [...liveParked, windowSlot];

  /*
   * 已经能直接出画的那几条：停着的（收起来那一刻量过 `mediaReady`）与正开着的那一扇
   * （窗里解出元数据后上报、落在槽位上）。tip 末尾那枚就绪 tag 两处都写「已就绪」；
   * 图标上的半透明次级小点仍只落在停着的那些上（见 shelf-bar 的 `!active` 判定）。
   */
  const warmEntryIds = [...liveParked, ...(windowSlot === null ? [] : [windowSlot])]
    .filter((slot) => slot.mediaReady === true)
    .map((slot) => slot.entry.id);

  /*
   * 内容被删掉：架里指向它的条目一起消失。
   * 正在显示的那一条之后去哪，看这扇窗从哪来：
   * - 从列表点开接管（`openedFrom: 'page'`）：只摘条目，窗自己按内容列表收尾
   *   （媒体顺位切下一张，笔记 / 记录窗关窗）；
   * - 点置物架图标打开：按置物架顺序切到下一项，只剩这一条才淡出关窗。
   * 媒体还多做两件事：把这条路径广播给开着的架窗（列表跟手去掉这一条），
   * 并把同一条从条目快照的列表里也摘掉——重开窗口时列表不能又冒出已删文件。
   */
  const removeDeletedContent = (content: ShelfDeletedContent) => {
    if (content.kind === 'media') {
      setDeletedMedia((prev) => ({
        path: content.path,
        seq: (prev?.seq ?? 0) + 1,
      }));

      const pruned = withoutDeletedMediaItem(entriesRef.current, content.path);

      if (pruned !== entriesRef.current) {
        writeEntries(pruned);
      }
    }

    const openedFromPage = windowSlot?.openedFrom === 'page';

    for (const id of shelfEntryIdsOfDeletedContent(entriesRef.current, content)) {
      remove(id, openedFromPage ? 'content' : undefined);
    }
  };

  const contextValue: ShelfContextValue = {
    activeEntryId,
    clear,
    collect,
    deletedMedia,
    shelfOpen,
    entries,
    fullscreenCount,
    hoverEntryId,
    minimize,
    nativeFullscreen,
    openIfShelved,
    parkedEntryIds: liveParked.map((slot) => slot.entry.id),
    receivingIds,
    registerModal,
    remove,
    removeDeletedContent,
    reportFullscreen: reportShelfFullscreen,
    reportMediaReady,
    reportWindowEntry,
    requestCloseWindow,
    restore,
    setWindowFullscreen,
    stepWindow,
    toggleShelfOpen,
    warmEntryIds,
    windowFullscreen,
    windowOwnerId,
  };

  return (
    <ShelfContext.Provider value={contextValue}>
      {children}
      {shelfBarHidden ? null : <ShelfBar />}
      {hostSlots.map((slot) => (
        <ShelfWindowHost
          barHidden={shelfBarHidden}
          key={slot.entry.id}
          onExited={finishClosing}
          onParked={parkWindow}
          onRequestClose={requestCloseWindow}
          slot={slot}
        />
      ))}
      <ShelfArrow
        enabled={
          !shelfBarHidden &&
          iconOwned &&
          windowSlot.phase === 'opening' &&
          shelfOpen &&
          entries.length > 0 &&
          !windowFullscreen &&
          !nativeFullscreen
        }
        surfaceId={windowSlot?.entry.id}
      />
    </ShelfContext.Provider>
  );
};

export default ShelfProvider;
