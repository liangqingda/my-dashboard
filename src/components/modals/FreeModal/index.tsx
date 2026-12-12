/**
 * 弹窗外壳：Mantine `Modal` 加项目统一外观。框体、header 与正文区只在这里定义一次；
 * 业务弹窗通过 props 给标题、操作与正文。全屏状态由调用方持有，这里只读 `active`。
 */

import { FocusTrap, Modal } from '@mantine/core';
import { useCallback, useRef, useState } from 'react';

import {
  DOCK_ARROW_HEIGHT,
  DOCK_ARROW_WIDTH,
  DOCK_WINDOW_Z_INDEX,
} from '@/dock/constants';
import { useDockWindowOpenedFrom } from '@/dock/dock-window/opened-from-context';
import { useSettings } from '@/settings/hooks/useSettings';
import { cx } from '@/utils/cx';

import BackToTopAction from './BackToTopAction';
import HeaderTitle from './HeaderTitle';
import { useAutoHideHeader } from './hooks/useAutoHideHeader';
import { useDeferredListToggle } from './hooks/useDeferredListToggle';
import { useDockArrowAnchor } from './hooks/useDockArrowAnchor';
import { useDockNav } from './hooks/useDockNav';
import { useDockMinimize } from './hooks/useDockMinimize';
import { useEscapeOnFullscreenExit } from './hooks/useEscapeOnFullscreenExit';
import { useFillFrameAtOpen } from './hooks/useFillFrameAtOpen';
import { useModalClosePlan } from './hooks/useModalClosePlan';
import { useModalDockState } from './hooks/useModalDockState';
import { useModalLayerGate } from './hooks/useModalLayerGate';
import { useModalSurfaceMotion } from './hooks/useModalSurfaceMotion';
import { useOverlayFocusGuard } from './hooks/useOverlayFocusGuard';
import { useModalShortcuts } from './hooks/useModalShortcuts';
import {
  HEADER_REVEAL_DURATION,
  MODAL_FADE_DURATION,
  MODAL_FILL_BOTTOM_GAP,
  MODAL_FILL_EDGE_GAP,
  MODAL_FIXED_GAP,
} from './constants';
import type { FreeModalProps } from './types';

import styles from './index.scss';

/** header 选择器：给「指针停在 header 上就别自动收起」用，业务侧也拿它收播放器控制栏 */
export const MODAL_HEADER_SELECTOR = `.${styles.header}`;

/**
 * 框体那一层的选择器：给「只有指针落在内容框里才算活动」用。
 * 弹窗外面那层遮罩不属于内容——预览弹窗非全屏时四周都是遮罩，在遮罩上挪指针不该唤出 header。
 */
export const MODAL_CONTENT_SELECTOR = `.${styles.content}`;

/**
 * 这扇窗是不是「某颗图标的窗」：只有点图标打开（`origin: 'dock'` 且 `dock` 唤起）才算。
 * 页面里点开、由坞窗接管的窗虽然也是 `origin: 'dock'`，但它从页面唤起——上一个 / 下一个跟着
 * 内容这份列表、方括号照常，也不占任何图标的「挂着 / hover」位。视频预览要拿同一份判据决定
 * 方向键去向与提示，所以判据从外壳导出，两边不各写一份。
 */
export const useDockWindowFromIcon = (
  origin: 'page' | 'dock' | undefined,
): boolean => {
  const openedFrom = useDockWindowOpenedFrom();

  return origin === 'dock' && openedFrom === 'dock';
};

/** 弹窗外壳：业务侧只管标题、右侧操作与正文，header 排布与固定按钮都在这里 */
const FreeModal = ({
  back,
  beforeMinimize,
  bodyClassName,
  centered = true,
  children,
  closeButton = true,
  closeLabel = '关闭',
  closeOnClickOutside = true,
  closeOnEscape = true,
  closeOnSpace,
  contentClassName,
  contentStyle,
  copy,
  dock,
  extraKeys,
  frame = 'fill',
  fullscreen,
  fadeOnly = false,
  headerActions,
  headerOverlay,
  headerSecondary,
  headerTail,
  innerClassName,
  keepMounted = false,
  media,
  nav,
  onClose,
  onMinimize,
  onRequestDelete,
  onRequestEscape,
  onCapture,
  onSeek,
  listToggle,
  opened,
  overlayTone = 'light',
  restoreOwnerOnSpace = true,
  shortcutsEnabled = true,
  size = 'min(1200px, 92vw)',
  spaceAction = 'dismiss',
  surfaceId,
  title,
  tipDark = false,
  topLayer = false,
  trapFocus = true,
  zIndex,
}: FreeModalProps) => {
  /** 框体根节点：弹窗里的「回到顶部」按它划作用域，只认框内的滚动 */
  const rootRef = useRef<HTMLDivElement | null>(null);

  /**
   * 全屏切换入口：`showToggle: false` 时不画按钮（切换入口暂时该收掉时用，如编辑态），
   * 但只要给了 `onToggle`，`F` 快捷键照常生效；尺寸由 `active` 单独决定，两件事分开。
   */
  const onToggleFullscreen = fullscreen?.onToggle;

  /** 收坞 / 移除 / 关闭三件事的入口：header 按钮、`M`、行尾 X 各取一份 */
  const {
    canMinimize,
    canRemove,
    collect: collectToDock,
    contentDocked,
    minimize: minimizeToDock,
    refreshEntry,
    remove: removeFromDock,
  } = useDockMinimize({ beforeMinimize, dock, onClose, onMinimize, opened });
  /** 全站设置：收坞按钮点一下是「只加入程序坞」还是「收进并关闭」 */
  const { settings: appSettings } = useSettings();
  /**
   * 整屏 / 网页全屏都算展开：只用来告诉程序坞「这一扇正占着整屏」，
   * 方向键不再因为全屏整组收掉——交给媒体的窗（视频）仍由 `useModalShortcuts` 先吃方向键。
   */
  const fullscreenActive = fullscreen?.reportActive ?? (fullscreen?.active === true);
  /**
   * 这扇坞窗是被页面里点开接管的：窗内上一个 / 下一个跟着页面这份列表（与页面弹窗同口径），
   * 方括号照常翻篇、header 报内容的计数；只有点图标打开的窗才按程序坞条目排，
   * 「挂着哪颗图标」那套（hover 态、空格装回）也只属于后者。
   */
  const fromIcon = useDockWindowFromIcon(dock?.origin);
  const { backgroundDockWindow, docked, offDock, restoreOwnerEntry } =
    useModalDockState({
      canRemove,
      dock,
      fromIcon,
      fullscreenActive,
      opened,
    });
  /**
   * 上面压着一层（确认层）时整扇窗让位：Esc、空格、整套快捷键与焦点陷阱一起收掉，
   * 这一下只留给最上面那层。判据见 `useModalLayerGate`，调用方不用再手传三个 `!confirming`。
   */
  const standDown = useModalLayerGate({ opened, topLayer });

  /** 坞条露着才是铺满档；成不成立在开窗那一刻定，这一窗开着期间不跟着坞条开合翻 */
  const fillFrame = useFillFrameAtOpen(opened);
  /**
   * 非全屏框体的两种档位：`fill` 铺满坞条上方那一整块（全站默认），`fixed` 是内容量确定的小窗。
   * 铺满档只在**坞条露着**时成立——坞条收着 / 坞里空着，框体回到统一之前那一档（上下同一档留白、
   * 宽度走 `size`、居中），底部不为一条看不见的坞条空出位置；成不成立在开窗那一刻定，
   * 这一窗开着期间不跟着坞条开合翻（见 `useFillFrameAtOpen`）。
   * 铺满档的几何只在这里定一次——程序坞窗不再有单独的尺寸分支，它只多画一枚指向图标的箭头。
   */
  const isFill = frame === 'fill' && fillFrame;
  const gapTop = isFill ? MODAL_FILL_EDGE_GAP : MODAL_FIXED_GAP;
  const gapBottom = isFill ? MODAL_FILL_BOTTOM_GAP : MODAL_FIXED_GAP;
  /**
   * 铺满档的宽度：视口宽减去左右贴边留白。这一档的框体不画左右描边（见 `.contentFill`），
   * 不用给描边留位置；内层容器两侧那 5vw 由 `.innerFill` 清掉，
   * 否则 `max-width: 100%` 会把宽度卡在 90vw。
   */
  const fillWidth = `calc(100vw - ${MODAL_FILL_EDGE_GAP * 2}px)`;
  const modalSize = isFill ? fillWidth : size;
  /**
   * 框体底下那枚指着激活图标的箭头：只属于**从图标打开的**坞窗（页面里点开接管的那一扇
   * 不占任何图标的位，没有可指的格），全屏铺满时也不画。
   */
  const dockArrow = useDockArrowAnchor({
    enabled: dock?.origin === 'dock' && fromIcon && opened && !fullscreenActive,
    surfaceId: dock?.surfaceId ?? dock?.id,
  });

  /** 从打开点长出来、关闭缩回同一个打开点（换过篇才按现在这一条那一格）；坞窗交 Provider，这里只管页面弹窗；全屏 / 引用层不做几何位移，只淡入淡出 */
  const { isClosing, requestClose, surfaceProps } = useModalSurfaceMotion({
    dock,
    fadeOnly,
    fullscreenActive: fullscreen?.active === true,
    onClose,
    opened,
    surfaceId,
  });

  /** 关闭编排：坞窗回图标，页面弹窗回打开点（坞里已有那条时只刷新条目不飞） */
  const closeAction = useModalClosePlan({
    dock,
    docked,
    minimize: minimizeToDock,
    onMinimize,
    refreshEntry,
    requestClose,
  });

  /**
   * 收坞按钮的口径：判据是**窗里正在显示的那一条在不在坞里**（`contentDocked`），
   * 与窗挂在哪颗图标上无关。
   * - 已收录：接约定「从程序坞移除」——只摘这颗图标，窗留在原地继续用（单键 `M` 与它同档）；
   * - 未收录且设置选「只加入」：加条目、窗留在原地；
   * - 未收录、设置选「加入并关闭」：收进去的同时收起这一窗。
   */
  const collectOnly =
    canMinimize && appSettings.dockButton === 'collect' && !contentDocked;

  /** header 横线与单键 `m` 共用：已收录 -> 移除，未收录 -> 加入 / 收进并关闭 */
  const handleDockAction = useCallback(() => {
    if (contentDocked) {
      removeFromDock();

      return;
    }

    if (collectOnly) {
      collectToDock();

      return;
    }

    minimizeToDock();
  }, [collectOnly, collectToDock, contentDocked, minimizeToDock, removeFromDock]);

  const dockShortcut =
    canMinimize && dock?.disabled !== true ? handleDockAction : undefined;

  /*
   * 空格在「窗内翻到程序坞外」（图标上是「恢复到它自己那条」的 hover 态）时改走装回：
   * 与点那颗图标同口径，既不收起也不真关；自己带空格去向设置的窗（视频预览）不吃这一条
   */
  const spaceFallback =
    offDock && restoreOwnerOnSpace ? restoreOwnerEntry : undefined;
  const spaceDismiss = spaceFallback ?? (docked ? closeAction : undefined);
  /** 空格 quit 与行尾 X 同一口径：都是关闭（已收录时条目留着，移除归横线按钮） */
  const spaceClose =
    spaceAction === 'close' ? spaceFallback ?? closeAction : undefined;
  /** 方向键交给媒体（视频播放中 / 全屏的快进后退）时，header 的翻页提示不能再挂 `← / →` */
  const arrowsOwnedByMedia = onSeek !== undefined;
  const { arrowNav: dockArrowNav, headerNav } = useDockNav(
    dock,
    nav,
    !arrowsOwnedByMedia,
    /*
     * 引用层（带 `back`，坞窗里临时看另一篇）不报程序坞条目翻篇与计数：
     * 它只是父窗上叠的临时一层，header 只留返回；切坞条目仍走图标与快捷键。
     */
    fromIcon && back === undefined,
  );
  const effectiveZIndex =
    zIndex ?? (dock?.origin === 'dock' ? DOCK_WINDOW_Z_INDEX : undefined);
  const escapeOverridden = Boolean(onRequestEscape);

  /** 整屏里的 Esc 被浏览器吞掉：业务按 `fullscreenchange` 反推上来，仍按 Esc 同一口径收场 */
  useEscapeOnFullscreenExit({
    close: closeAction,
    closeOnEscape: closeOnEscape && !standDown,
    escapeOverridden,
    onRequestEscape,
    opened,
    tick: fullscreen?.userExitTick,
  });

  /**
   * header 浮层：只有媒体预览这类「打开先看画面」的弹窗会传 `headerOverlay`。
   * 显隐由外壳跟指针收放，弹层 / 二次确认开着时 `suspended` 让它恒为可见。
   */
  const headerIsOverlay = headerOverlay !== undefined;
  /**
   * 列表快捷键的第一阶段：header 已经亮出来、但列表还没开。
   * 这一小段里冻住 header 的显隐——指针这会儿晃到遮罩上就别把它收回去，
   * 不然弹层会在它重新浮出之前按收起态的位置开出来。
   */
  const [listRevealPending, setListRevealPending] = useState(false);
  const { reveal: revealHeader, visible: headerVisible } = useAutoHideHeader({
    enabled:
      headerOverlay !== undefined &&
      headerOverlay.suspended !== true &&
      !listRevealPending,
    holdSelector: MODAL_HEADER_SELECTOR,
    ignoreSelector: headerOverlay?.ignoreSelector,
    surfaceSelector: headerIsOverlay ? MODAL_CONTENT_SELECTOR : undefined,
  });
  /** 收起态只对浮层 header 有意义：普通流 header 不参与显隐 */
  const headerHidden = headerIsOverlay && !headerVisible;

  /**
   * 列表快捷键（`L`）：收起态的 header 整条上移，弹层锚在按钮上，此刻开出来会浮高一整条，
   * 所以先 `reveal` 把它滑下来、等它落位再开弹层；时序与取消都由 `useDeferredListToggle` 管。
   */
  const { toggle: toggleList } = useDeferredListToggle({
    chromeHidden: listToggle?.anchoredInHeader === true && headerHidden,
    delay: HEADER_REVEAL_DURATION,
    enabled: opened,
    endReveal: () => setListRevealPending(false),
    onToggle: listToggle?.onToggle,
    revealChrome: () => {
      setListRevealPending(true);
      revealHeader();
    },
  });

  /**
   * 空格关窗与翻页 / 全屏 / 复制 / 删除快捷键：业务弹窗不用各自实现。
   * 空格默认与 Esc 同口径；其余键由 `shortcutsEnabled` 整组把关，复制与删除另按能力挂接。
   */
  useModalShortcuts({
    closeOnSpace: closeOnSpace ?? closeOnEscape,
    copy: copy?.text,
    copyMessage: copy?.message,
    disabled: shortcutsEnabled === false || backgroundDockWindow || standDown,
    enabled: opened,
    /*
     * 全屏里方向键照旧切程序坞条目；交给媒体的窗（视频）由 `useModalShortcuts` 的
     * 快进 / 后退分支先吃，轮不到这里。页面里点开接管的窗仍然把方向键留给内容。
     */
    arrowNav: fromIcon ? dockArrowNav : undefined,
    extraKeys,
    nav,
    /*
     * 程序坞窗口不认方括号翻篇：那套键位在坞窗里只会和「切程序坞条目」搅在一起。
     * 例外是页面里点开接管的那一扇——它本来就从页面唤起，方括号照常翻页面这份内容。
     */
    navKeys: dock?.origin !== 'dock' || !fromIcon,
    onCapture,
    onClose: closeAction,
    onDismiss: spaceDismiss,
    /* 空格选了「关闭弹窗」：与行尾 X 同一口径，不经过「收回程序坞」；翻到坞外时同样先装回 */
    onSpaceClose: spaceClose,
    onRequestDelete,
    onRequestEscape,
    onSeek,
    onToggleDock: dockShortcut,
    onToggleFullscreen,
    onToggleList: listToggle === undefined ? undefined : toggleList,
    onTogglePlay: media?.onTogglePlay,
  });

  const isOverlayFocusGuard = useOverlayFocusGuard();

  const handleOverlayClick = () => {
    // 正在收起：这一下不再触发另一条关闭路径
    if (isClosing() || isOverlayFocusGuard()) {
      return;
    }

    // 已收录的窗：遮罩只负责「收起」（条目保留）；没收录的普通弹窗仍按 closeOnClickOutside 关闭
    if (docked) {
      closeAction();

      return;
    }

    if (closeOnClickOutside) {
      closeAction();
    }
  };

  return (
    <Modal
      centered={isFill ? false : centered}
      classNames={{
        root: styles.root,
        body: cx(
          styles.body,
          frame === 'fixed' && styles.bodyFixed,
          bodyClassName,
        ),
        content: cx(
          styles.content,
          frame === 'fixed' && styles.contentFixed,
          fullscreen?.active && styles.contentFullscreen,
          isFill && styles.contentFill,
          contentClassName,
        ),
        inner: cx(
          fullscreenActive ? styles.innerFullscreen : styles.inner,
          dockArrow !== null && styles.innerDockArrow,
          isFill && styles.innerFill,
          innerClassName,
        ),
        header: cx(
          styles.header,
          headerIsOverlay && styles.headerOverlay,
          headerHidden && styles.headerHidden,
          tipDark && styles.headerOverlayOnMedia,
        ),
        title: styles.title,
      }}
      closeOnClickOutside={false}
      closeOnEscape={closeOnEscape && !escapeOverridden && !standDown}
      {...surfaceProps}
      fullScreen={fullscreen?.active ?? false}
      /* 收坞保活的窗：关掉时留在 DOM 里，收起期间键盘与焦点陷阱一并停用 */
      keepMounted={keepMounted}
      /*
       * 保活不用 `Activity` 那套（它会把子树里的 effect 一起停掉）：视频要留着「暂停」这条
       * effect 在收起那一刻跑，所以改成藏着不卸载——`<video>` 与它的 effect 都还在。
       */
      keepMountedMode="display-none"
      /* Esc 与空格 / 遮罩同口径：已收录的窗收回程序坞、条目保留；X 才负责连条目一起删 */
      onClose={closeAction}
      opened={opened}
      overlayProps={{
        className: cx(
          styles.overlay,
          overlayTone === 'dark' && styles.overlayMedia,
        ),
        onClick: handleOverlayClick,
        /* 退出时长归零：真正淡出由 `useModalMotion` 与框体同步做，组件库这边不等它 */
        transitionProps: { duration: MODAL_FADE_DURATION, exitDuration: 0 },
      }}
      padding={0}
      radius="md"
      ref={rootRef}
      size={modalSize}
      style={{
        /* 非全屏的上下留白与可用高度（见 `index.scss` 的 `.root`）；全屏两档读不到 */
        '--modal-gap-bottom': `${gapBottom}px`,
        '--modal-gap-top': `${gapTop}px`,
        /* 箭头的形状取常量，箭头本身画在内层容器上，位置由 `useDockArrowAnchor` 量出来 */
        '--dock-arrow-height': `${DOCK_ARROW_HEIGHT}px`,
        '--dock-arrow-width': `${DOCK_ARROW_WIDTH}px`,
        /* 箭头底色跟框体底边一致：媒体预览是黑舞台，阅读窗是画布纸 */
        '--dock-arrow-surface': overlayTone === 'dark' ? '#000' : 'var(--app-bg)',
        ...(dockArrow === null
          ? undefined
          : {
              '--dock-arrow-bottom': `${dockArrow.bottom}px`,
              '--dock-arrow-x': `${dockArrow.x}px`,
            }),
      }}
      styles={{ content: contentStyle }}
      title={
        <HeaderTitle
          back={back}
          canMinimize={canMinimize}
          closeButton={closeButton}
          closeLabel={closeLabel}
          collectOnly={collectOnly}
          collected={contentDocked}
          dockDisabled={dock?.disabled === true}
          fullscreen={fullscreen}
          headerActions={headerActions}
          headerSecondary={headerSecondary}
          headerTail={headerTail}
          nav={headerNav}
          onClose={closeAction}
          onDockAction={handleDockAction}
          tipDark={tipDark}
          title={title}
        />
      }
      /*
       * 组件库这条过渡全程交给这里的两支动画（`useModalMotion`）：开窗直接从打开点长，
       * 关窗先播收缩、播完才真正 `onClose`。组件库自己再淡一次就会和几何动画叠在一起。
       */
      transitionProps={{ duration: 0, exitDuration: 0 }}
      trapFocus={trapFocus && !backgroundDockWindow && !standDown}
      withCloseButton={false}
      zIndex={effectiveZIndex}
    >
      {/*
        初始焦点落在隐藏节点上（`data-autofocus` + `tabindex=-1`，全局样式不给它画焦点环）：
        Mantine 的 FocusTrap 默认会把焦点给内容里第一颗可 Tab 的按钮，也就是 header 的
        「上一条」——弹窗一开那颗按钮就被聚焦，之后按任何键它还会亮一圈主色焦点环，
        看着像「刚才点的是它」。Tab 的第一个落点仍是第一颗真实控件。
      */}
      <FocusTrap.InitialFocus />
      {children}
      {/* 只在开着时挂：关掉即卸载，重开从「没滚过」重新算 */}
      {opened ? <BackToTopAction rootRef={rootRef} /> : null}
    </Modal>
  );
};

export default FreeModal;
