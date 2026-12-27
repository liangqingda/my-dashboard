/** 程序坞应用级容器：条目存储、窗口控制器与弹窗登记栈；挂在 App 层，切页 / 刷新仍在 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import DockArrow from '../dock-arrow';
import DockBar from '../dock-bar';
import DockWindowHost from '../dock-window';
import { DOCK_ENTRIES_STORAGE_KEY, DOCK_OPEN_STORAGE_KEY } from '../constants';
import { DockContext } from '../context';
import { useDockBarHidden } from '../hooks/useDockBarHidden';
import { useDockFullscreen } from '../hooks/useDockFullscreen';
import { useDockModalStack } from '../hooks/useDockModalStack';
import {
  dockEntryIdsOfDeletedContent,
  withoutDeletedMediaItem,
} from '../utils/dock-deletion';
import { isSameDockedNote } from '../utils/dock-content';
import { DOCK_ENTRIES_CODEC } from '../utils/dock-entries';
import { notifyDockPersistFailed } from '../utils/dock-notice';
import { prefetchDockWindows } from '../windows/registry';
import type {
  DockContextValue,
  DockDeletedContent,
  DockEntry,
  DockMediaDeletion,
} from '../types';

import { useDockWindowController } from './hooks/useDockWindowController';

const DockProvider = ({ children }: { children: ReactNode }) => {
  /**
   * 程序坞页不画坞条（页面本身就在铺坞里的条目）：
   * 坞条与那枚箭头整个不渲染，快捷键 `J` 也不改开合态——否则改的是一份看不见的状态。
   */
  const dockBarHidden = useDockBarHidden();
  const [entries, setStoredEntries] = useStoredState(
    DOCK_ENTRIES_STORAGE_KEY,
    DOCK_ENTRIES_CODEC,
  );
  /** 程序坞条展开态：坞条只按它渲染，快捷键 / 收进新窗口改这一份并落存储；进全屏的临时收起 / 恢复走 setDockOpenLocal，不落存储 */
  const [dockOpen, setDockOpen, setDockOpenLocal] = useStoredState(
    DOCK_OPEN_STORAGE_KEY,
    FLAG_CODEC,
  );
  /**
   * 当前这扇坞窗的铺满会话（不写存储）：窗内换内容时跟着新内容走，
   * 收起 / 关窗 / 重新打开回到非全屏。CSS 铺满与浏览器整屏都算。
   */
  const [windowFullscreen, setWindowFullscreenState] = useState(false);
  const windowFullscreenRef = useRef(false);

  const setWindowFullscreen = useCallback((active: boolean) => {
    windowFullscreenRef.current = active;
    setWindowFullscreenState(active);
  }, []);
  /** 最近一次媒体删除（带序号）：开着的坞窗按它把自己列表里的这一条去掉 */
  const [deletedMedia, setDeletedMedia] = useState<DockMediaDeletion | null>(null);
  const { fullscreenCount, nativeFullscreen, reportFullscreen } =
    useDockFullscreen();
  const { activeEntryId: modalEntryId, modalStack, registerModal } =
    useDockModalStack(entries);

  const entriesRef = useRef(entries);

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  /*
   * 坞里已有的窗先把渲染器预取下来：恢复时只剩挂载与取数，不再等模块下载。
   * 收进坞那一刻也会走到这里（条目变了就补一次），下次点开同样是热的。
   */
  useEffect(() => {
    prefetchDockWindows(entries.map((entry) => entry.kind));
  }, [entries]);

  /*
   * 每次改条目都整份写一遍存储：写不进去时本轮仍按内存里的列表走，
   * 但不能让它悄悄变成「刷新后全没了」——当场提示一句。
   */
  const writeEntries = (next: DockEntry[]) => {
    entriesRef.current = next;

    if (!setStoredEntries(next)) {
      notifyDockPersistFailed();
    }
  };

  /** 进全屏前的展开态：退出后要恢复，而不是把程序坞一直收着 */
  const fullscreenRef = useRef(false);
  const openBeforeFullscreenRef = useRef(false);
  /**
   * 这一扇坞窗开着期间铺满过没有：整屏里按 `Esc` 是浏览器先退全屏、再按关窗口径收场，
   * 到真正关窗时 `windowFullscreen` 已经翻假；凭这一位仍认得出「这扇窗是从全屏里关掉的」。
   */
  const windowHadFullscreenRef = useRef(false);
  /** 上一次记过铺满的那扇窗是谁：换窗口时铺满记录重新算 */
  const openedWindowIdRef = useRef<string | null>(null);

  /**
   * 这一扇坞窗收没了（`X` 关闭、Esc / 遮罩 / 空格，或收进程序坞），且它开着的这段时间铺满过：
   * 先退出整屏（全屏里坞条本该藏着，不退就既看不到坞条、也回不到普通尺寸），
   * 再把坞条**当场**展开并写进恢复位——关掉一扇全屏窗之后，用户要的是坞里那些图标，
   * 不该退回进全屏前的收起态（全屏里用 `J` 收起过也一样）。
   * 直接展开而不只靠全屏 effect：那一趟退出可能早于关窗（Esc、预览自己先退整屏）已经跑完。
   */
  const handleWindowClosed = useCallback((wasFullscreen: boolean) => {
    if (!wasFullscreen && !windowHadFullscreenRef.current) {
      return;
    }

    openBeforeFullscreenRef.current = true;
    setDockOpen(true);

    if (document.fullscreenElement !== null) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, [setDockOpen]);

  const {
    activeEntryId: windowActiveEntryId,
    clear,
    collect,
    finishClosing,
    minimize,
    openIfDocked,
    parkWindow,
    parkedSlots,
    receivingArrive,
    receivingIds,
    receivingShrink,
    remove,
    removeWindowEntry,
    reportMediaReady,
    reportWindowEntry,
    requestCloseWindow,
    restore,
    stepWindow,
    windowEntryId,
    windowEntryIdRef,
    windowOwnerId,
    windowSlot,
  } = useDockWindowController({
    entries,
    entriesRef,
    modalStack,
    onWindowClosed: handleWindowClosed,
    setWindowFullscreen,
    windowFullscreenRef,
    writeEntries,
  });

  /*
   * 坞窗自己的全屏上报：除了记进 `fullscreenCount`（坞条减淡 / 收起），
   * 还要写这一扇窗的铺满会话——只有当前这一条的上报算数，
   * 页面弹窗、坞窗里点开的二层弹层上报的是它们自己的全屏，不能改这一扇的口径。
   */
  const reportDockFullscreen = useCallback(
    (id: string, active: boolean) => {
      reportFullscreen(id, active);

      if (windowEntryIdRef.current !== null && id === windowEntryIdRef.current) {
        setWindowFullscreen(active);
      }
    },
    [reportFullscreen, setWindowFullscreen, windowEntryIdRef],
  );

  /*
   * 不是每一种虚位都值得把坞条顶出来：
   * - 收进新条目（截图 / 页面弹窗收进坞）：要先看得见虚位，下一帧自动展开，收进期间
   *   （`data-instant`）只留透明度过渡，位移不过渡，虚位先稳稳落在最终位置，再让克隆飞过去；
   * - 窗缩回图标（关闭 / 收进程序坞）：**只有全屏里才展开**——先把坞条露出来、顺手退出整屏，
   *   收起动画才有去处；非全屏时坞条收着就收着，收起动画退回原地淡出（见 `DockWindowHost`），
   *   不能为了这个落点把用户收起的坞条顶出来。
   * 坞里一条都没有时整条按 0 透明度藏着（见 `index.scss` 的 `data-empty`）：
   * 第一个条目到达、收起态展开时从 0 淡到 1，不在最终位置「啪」地出现。
   * 延后一帧是为了不把「渲染中同步改状态」当成一条连锁更新。
   */
  useEffect(() => {
    if (receivingIds.length === 0) {
      return undefined;
    }

    const insideFullscreen =
      windowFullscreen || fullscreenCount > 0 || nativeFullscreen;
    /** 全屏里关这一扇窗：这一窗开着的这段时间铺满过，收起动画要落在图标上，坞条得先出来 */
    const closingFullscreenWindow =
      receivingShrink && (insideFullscreen || windowHadFullscreenRef.current);

    if (!receivingArrive && !closingFullscreenWindow) {
      return undefined;
    }

    /* 整屏里坞条本来藏着，不走开坞条前缀那句话：退出整屏，动画才是落在普通尺寸的坞条上 */
    if (closingFullscreenWindow && document.fullscreenElement !== null) {
      void document.exitFullscreen().catch(() => undefined);
    }

    const frame = window.requestAnimationFrame(() => setDockOpen(true));

    return () => window.cancelAnimationFrame(frame);
  }, [
    fullscreenCount,
    nativeFullscreen,
    receivingArrive,
    receivingIds.length,
    receivingShrink,
    setDockOpen,
    windowFullscreen,
  ]);

  /*
   * 这一扇窗开着期间铺满过没有：一铺满就记下，窗收没了才清。
   * 关窗的收场要看它——整屏里按 `Esc` 时浏览器先退全屏，等真关窗那一下
   * `windowFullscreen` 已经翻假，只按「此刻铺满」判会漏掉这一趟。
   * 换了另一扇窗（坞内切条）时重新算，不把上一扇的铺满记到新的这扇头上。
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
   * 进入全屏先收起程序坞，退出时恢复进全屏前的展开态。
   * 原生全屏也算：虽然图片 / 视频预览会把浏览器全屏上报进 `fullscreenCount`，
   * 但别的入口直接进原生全屏时也得先收起，不能只靠减淡。
   * 这一趟收起 / 恢复只改本轮界面、不落存储：它是全屏会话的临时让位，不是用户改了偏好；
   * 落了存储，刷新（全屏随页面卸载 / 浏览器退出）回来就会按临时收起态渲染，进全屏前的展开态丢了。
   * 全屏期间用户手动开合（快捷键 `J`）以最后一次为准：`toggleDockOpen` 会把那个值写进恢复位，
   * 退出全屏不会再把它按回进全屏前的样子。
   * 全屏里关掉这一扇窗时恢复位已被 `handleWindowClosed` 改成「展开」，退出后坞条照样出来。
   * **layout effect**：坞条显隐就是坞窗非全屏档位的判据（`useDockBarShown` → 铺满 / 居中）。
   * 放到被动 effect 里，退出全屏会先画一帧「坞条还没回来、窗按居中旧档摆」，下一帧才跳成铺满档——
   * 那一跳就是切换全屏时的那一下闪。这一趟要落在同一次绘制里。
   */
  useLayoutEffect(() => {
    const inside = windowFullscreen || fullscreenCount > 0 || nativeFullscreen;

    if (inside && !fullscreenRef.current) {
      openBeforeFullscreenRef.current = dockOpen;
      setDockOpenLocal(false);
    } else if (!inside && fullscreenRef.current) {
      setDockOpenLocal(openBeforeFullscreenRef.current);
    }

    fullscreenRef.current = inside;
  }, [dockOpen, fullscreenCount, nativeFullscreen, setDockOpenLocal, windowFullscreen]);

  /**
   * 开合程序坞条：右下角开关与全站快捷键 `J` 共用。
   * 坞里一条都没有时没有可展开的条目，程序坞页整条不画，两种情况都返回 `false`
   * 让快捷键放行、不写存储。
   */
  const toggleDockOpen = useCallback((): boolean => {
    if (dockBarHidden || entriesRef.current.length === 0) {
      return false;
    }

    const next = !dockOpen;

    if (fullscreenCount > 0 || nativeFullscreen || windowFullscreen) {
      openBeforeFullscreenRef.current = next;
    }

    setDockOpen(next);

    return true;
  }, [
    dockBarHidden,
    dockOpen,
    fullscreenCount,
    nativeFullscreen,
    setDockOpen,
    windowFullscreen,
  ]);

  /*
   * 页面里浮着的同一扇弹窗也算激活：没有程序坞窗口时落到弹窗登记栈；
   * 有窗口时看窗口当前条目，**点图标打开的**窗翻到程序坞外的一条内容时退成窗挂着的那颗图标——
   * 窗还挂在它这儿，只是内容暂时不是它的。页面里点开接管的窗不属于任何图标（`openedFrom: 'page'`），
   * 翻到坞外内容时哪颗都不亮。
   */
  const iconOwned = windowSlot?.openedFrom === 'dock';
  /**
   * 窗里正显示的这条在坞里是哪一格：先按 id 认（窗自己上报的那份）；
   * 认不到再按「同一篇」认一次——老条目的 id 是按标题拼的，窗上报的是带相对路径的那份，
   * 只按 id 比会让图标既不长亮标记、又误落到「翻到坞外」的 hover 态。
   */
  const contentEntry = windowSlot?.contentEntry ?? null;
  const dockedContentId =
    windowActiveEntryId ??
    (contentEntry?.kind === 'markdown-preview'
      ? (entries.find((entry) => isSameDockedNote(entry, contentEntry.snapshot))
          ?.id ?? null)
      : null);
  const activeEntryId =
    windowSlot === null
      ? modalEntryId
      : dockedContentId ?? (iconOwned ? windowOwnerId : null);
  /*
   * 窗里翻到一条程序坞里没有的内容：窗挂着的那颗图标在激活之上再叠一层 hover 态
   * （放大 + 图标阴影 + 「点击恢复」的 tip），提示点它能装回自己的内容；
   * 翻到的内容本身在程序坞时不算，那时它自己那颗图标是亮实心主标记。
   * 同样只属于点图标打开的窗：页面唤起的窗没有「挂着哪颗图标」这回事。
   */
  const hoverEntryId =
    iconOwned && windowEntryId !== null && dockedContentId === null
      ? windowOwnerId
      : null;

  /*
   * 停着的窗只是藏着：条目被移出程序坞后没有图标可点，这里按条目直接不渲染（实例随之卸载），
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
   * 图标上的半透明次级小点仍只落在停着的那些上（见 dock-bar 的 `!active` 判定）。
   */
  const warmEntryIds = [...liveParked, ...(windowSlot === null ? [] : [windowSlot])]
    .filter((slot) => slot.mediaReady === true)
    .map((slot) => slot.entry.id);

  /*
   * 内容被删掉：坞里指向它的条目一起消失（笔记可能连着它的子区块）。
   * 正在显示的那一条之后去哪，看这扇窗从哪来：
   * - 从列表点开接管（`openedFrom: 'page'`）：只摘条目，窗自己按内容列表收尾
   *   （媒体顺位切下一张，笔记 / 记录窗关窗）；
   * - 点程序坞图标打开：按程序坞顺序切到下一项，只剩这一条才淡出关窗。
   * 媒体还多做两件事：把这条路径广播给开着的坞窗（列表跟手去掉这一条），
   * 并把同一条从条目快照的列表里也摘掉——重开窗口时列表不能又冒出已删文件。
   */
  const removeDeletedContent = (content: DockDeletedContent) => {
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

    for (const id of dockEntryIdsOfDeletedContent(entriesRef.current, content)) {
      remove(id, openedFromPage ? 'content' : undefined);
    }
  };

  const contextValue: DockContextValue = {
    activeEntryId,
    clear,
    collect,
    deletedMedia,
    dockOpen,
    entries,
    fullscreenCount,
    hoverEntryId,
    minimize,
    nativeFullscreen,
    openIfDocked,
    parkedEntryIds: liveParked.map((slot) => slot.entry.id),
    receivingIds,
    registerModal,
    remove,
    removeDeletedContent,
    removeWindowEntry,
    reportFullscreen: reportDockFullscreen,
    reportMediaReady,
    reportWindowEntry,
    requestCloseWindow,
    restore,
    setWindowFullscreen,
    stepWindow,
    toggleDockOpen,
    warmEntryIds,
    windowFullscreen,
    windowOwnerId,
  };

  return (
    <DockContext.Provider value={contextValue}>
      {children}
      {dockBarHidden ? null : <DockBar />}
      {hostSlots.map((slot) => (
        <DockWindowHost
          barHidden={dockBarHidden}
          key={slot.entry.id}
          onExited={finishClosing}
          onParked={parkWindow}
          onRequestClose={requestCloseWindow}
          slot={slot}
        />
      ))}
      <DockArrow
        enabled={
          !dockBarHidden &&
          iconOwned &&
          windowSlot.phase === 'opening' &&
          dockOpen &&
          entries.length > 0 &&
          !windowFullscreen &&
          !nativeFullscreen
        }
        surfaceId={windowSlot?.entry.id}
      />
    </DockContext.Provider>
  );
};

export default DockProvider;
