/**
 * 视频预览弹窗：`FreeModal` + `FreeVideo` 的 B 站式布局，播放操作收进底部控制栏，
 * 业务操作分两处：编辑（重命名）与删除在 header（同一组，排在整屏全屏左边），
 * 选集 / 截图 / 外部打开 / 设置 / 网页全屏在控制栏右侧。
 * 键盘：空格按设置（播放 / 暂停、收进程序坞、关闭弹窗），`Enter` 截图，`m` 静音，
 * `[` `]` 翻篇（仅页面窗），`←` `→` 快进 / 后退（页面窗可按设置改为翻篇，
 * 程序坞窗只在播放中或全屏时快进、暂停时切坞窗口），
 * `F` 整屏全屏，`Delete` 删除，`L` 开合选集；双击画面切整屏，单击播放 / 暂停要等一个双击窗口。
 * header 与控制栏默认藏着，指针活动才浮出；设置面板含步长、空格去向、悬停帧预览开关与大小、
 * 截图目录与「截图后显示 / 进坞」（方向键去向只在页面窗出现，程序坞窗按播放 / 全屏与否自动换去向）。
 * 页面窗打开时不读盘（只摆封面）：播放 / 截图 / 方向键那一下才挂地址；
 * 点图标打开的坞窗不懒，仍按「点回来立刻能播」走（见 `hooks/useMediaGate`）。
 */

import { useCallback, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import PreviewCounter from '@/components/feedback/PreviewCounter';
import FreeVideo from '@/components/file-preview/FreeVideo';
import {
  VIDEO_CONTROLS_SELECTOR,
  VIDEO_FALLBACK_ASPECT,
} from '@/components/file-preview/FreeVideo/constants';
import { useBrowserFullscreen } from '@/hooks/useBrowserFullscreen';
import FreeModal, { MODAL_HEADER_SELECTOR, useDockWindowFromIcon } from '@/components/modals/FreeModal';
import type { FreeModalSeekDirection } from '@/components/modals/FreeModal/types';
import PreviewSwitch from '@/components/panels/PreviewSwitch';
import { useSettings } from '@/settings/hooks/useSettings';
import { cx } from '@/utils/cx';

import { useAnchorPlayer } from './hooks/useAnchorPlayer';
import { useCaptureDock } from './hooks/useCaptureDock';
import { useDeletePause } from './hooks/useDeletePause';
import { useParkedMediaLoad } from './hooks/useParkedMediaLoad';
import { useRestartOnOpen } from './hooks/useRestartOnOpen';
import { useSaveProgressOnClose } from './hooks/useSaveProgressOnClose';
import { useFrameCapture } from './hooks/useFrameCapture';
import { useMediaGate } from './hooks/useMediaGate';
import { useVideoResume } from './hooks/useVideoResume';
import { useVideoOverlays } from './hooks/useVideoOverlays';
import { useVideoSettings } from './hooks/useVideoSettings';
import { useVideoViewport } from './hooks/useVideoViewport';
import type { VideoPreviewModalProps } from './types';
import { createVideoDock } from './utils/dock';
import { seekTargetTime } from './utils/seek';
import VideoFooterActions from './VideoFooterActions';
import VideoHeaderActions from './VideoHeaderActions';

import styles from './index.scss';

const VideoPreviewModal = ({
  activeId,
  blocked = false,
  dockId,
  dockOrigin = 'page',
  externalApp,
  items,
  keepMounted = false,
  onCapture,
  onClose,
  onMediaReady,
  onOpenExternal,
  onPickDir,
  onRequestDelete,
  onRequestEdit,
  onSelect,
  opened,
  storageScope,
  switchTick,
}: VideoPreviewModalProps) => {
  /** 换块滑动是否进行中：进行中先压住新片的读取 / 缓冲提示，滑完再放出来 */
  const [switching, setSwitching] = useState(false);
  /** 设置面板 / 选集 / 选集快捷键的时序都归 `useVideoOverlays` */
  const {
    closeOverlay,
    episodeOpen,
    onControlsVisibleChange,
    overlayOpen,
    setEpisodeOpen,
    setSettingsOpen,
    settingsOpen,
    toggleEpisodeList,
  } = useVideoOverlays({ opened });
  /**
   * 片源宽高比：普通窗里正文框按它收，画面正好填满、上下不再各留一截黑底。
   * 元数据还没解出来先按兜底 16:9 排；换片时**保留上一段的实际比例**，等新片子报自己的比例，
   * 不先跳回 16:9 再跳一次——那两下尺寸重算就是切上 / 下一段时弹窗闪的原因。
   */
  const [videoAspect, setVideoAspect] = useState(VIDEO_FALLBACK_ASPECT);
  /**
   * 锚点那支自己的比例：它翻走时不解元数据、也不会再报，这里替它记着。
   * 可见的换成它时按这个收框，不然弹窗会一直按上一片的比例收（竖屏切宽屏会闪一下尺寸）。
   */
  const [anchorAspect, setAnchorAspect] = useState<number | null>(null);
  /** 当前可见那一支的元素：可见的那支才挂上来，键盘、截图、静音、停泊暂停都读它 */
  const videoRef = useRef<HTMLVideoElement | null>(null);
  /**
   * 打开不读盘：页里点开的窗只摆封面，第一次真要画面（播放 / 截图 / 方向键）才挂地址；
   * 闸门按窗算——放行过之后，这一扇窗里再翻到的片子按原口径直接加载。
   * 点图标打开的坞窗不懒——那扇窗的承诺就是「点回来立刻能播」，图标上的热标记也靠打开即就绪。
   */
  const lazyLoad = dockOrigin !== 'dock';
  /**
   * 懒加载闸门：播放意图、截图等待与放行都收在它里面。
   * 弹窗在页面里常驻，关窗不卸载，所以放行状态按 `opened` 在关窗那一刻收回（见 hook）。
   */
  const mediaGate = useMediaGate({ lazy: lazyLoad, onReady: onMediaReady, opened, videoRef });

  /** 全站设置里的「续播」：关掉时程序坞窗接回来也要回片头（见 `useRestartOnOpen`） */
  const { resumePlayback, videoFullscreen } = useSettings().settings;
  /** 整屏全屏：走浏览器 Fullscreen API，占整块屏幕；停泊（框体藏着）时不认领会话 */
  const {
    active: fullscreen, exit, toggle: toggleBrowserFullscreen, userExitTick,
  } = useBrowserFullscreen({
    /* 程序坞窗始终从普通尺寸出来：全局「打开即全屏」只认页面里的预览 */
    autoEnter: opened && dockOrigin !== 'dock' && videoFullscreen,
    claim: opened,
  });

  /** 设置的值与各组改法：整组交给控制栏操作组往下转，这里不逐字段拆 */
  const { settings, ...settingsSetters } = useVideoSettings(storageScope);

  const index = items.findIndex((item) => item.id === activeId);
  const activeItem = index >= 0 ? items[index] : null;
  const activeItemId = activeItem === null ? null : activeItem.id;
  /**
   * 自己那条（锚点）：翻走只把它的解码器藏起来，切回来直接接着看。
   * 打开那一刻正在播的那条就是锚点——文件页是刚点开的那条，程序坞窗是从停泊接回的自己那条。
   */
  const anchor = useAnchorPlayer({ activeItemId, items, opened });
  const anchorItem =
    anchor.id === null
      ? null
      : items.find((item) => item.id === anchor.id) ?? null;
  /** 锚点那支自己的续播点与进度：翻到别处时它也不把进度记到别人名下 */
  const anchorResume = useVideoResume(anchorItem === null ? null : anchorItem.id);

  /**
   * 此刻在不在播：程序坞窗的方向键只在「播放中或全屏」时归媒体，暂停时让回切坞窗口。
   * 播放态连同「哪一条 / 哪一支」的钥匙一起存——换条、换支自然失效，不必在 effect 里复位。
   */
  const [playingReport, setPlayingReport] = useState<null | {
    key: string;
    playing: boolean;
  }>(null);
  const playingKey = `${activeItemId}:${anchor.visible ? 'own' : 'other'}`;
  const playing =
    playingReport !== null &&
    playingReport.key === playingKey &&
    playingReport.playing;
  /** 报播放态：旧支迟到的回报带着旧钥匙，不会按到新支头上 */
  const reportPlaying = (value: boolean) =>
    setPlayingReport({ key: playingKey, playing: value });

  useParkedMediaLoad({ opened, videoRef });
  useRestartOnOpen({ opened, resumePlayback, videoRef });
  /**
   * 续播点存在 localStorage 里：同一条关窗 / 收进程序坞 / 刷新页面后再打开，从上次离开的位置继续；
   * 不进程序坞快照，一天没更新即失效，换过同名文件或落在片头片尾时播放器会放弃。
   */
  const { reportProgress, resume, saveProgress } = useVideoResume(activeItemId);
  /** 锚点那支的落盘：与可见那支同一时刻各存一条 */
  const saveAnchorProgress = anchorResume.saveProgress;

  /** 关窗 / 收进程序坞 / 坞里删窗时各落盘一次（播放期间只在内存里更新） */
  useSaveProgressOnClose(opened, saveProgress, saveAnchorProgress);

  /**
   * 网页全屏：页面窗沿用设置里记住的偏好；程序坞窗固定普通尺寸，
   * 窗内可临时铺满，收起前复位（见 `useVideoViewport`）。
   */
  const {
    beforeMinimize, paintedFullscreen, popoverZIndex, toggleViewportFullscreen, viewportFullscreen,
  } = useVideoViewport({
    dockOrigin,
    exit,
    fullscreen,
    settings,
    setViewportFullscreen: settingsSetters.setViewportFullscreen,
  });

  /**
   * `←` / `→`：按设置的步长快进 / 后退。程序坞窗只在播放中或全屏时吃媒体，
   * 暂停且非全屏时让回切坞窗口（`⌘←` / `⌘→` 任何时候都能切）；
   * 页面窗把方向键交给它之后翻篇只剩方括号。
   */
  const seekBy = (direction: FreeModalSeekDirection) => {
    const element = videoRef.current;

    /* 懒加载还没挂地址：挪不动，这一下只负责把片子读起来（时长都没解出来，没有可去的时间点） */
    if (element === null || mediaGate.takeIdle(element, false)) {
      return;
    }

    element.currentTime = seekTargetTime(element, direction, settings.seekStep);
  };

  /**
   * 截图后是否显示这一张：设置里可以关掉，默认显示；关掉时只把条目收进程序坞（若「加入程序坞」开着），
   * 不摆居中卡片、不飞入，也就不会在画面上弹一下。
   * 卡片大小按当前播放器内容区的档位算；程序坞拒收（已满）时只给提示、不影响这张图已经写到磁盘。
   */
  const captureDock = useCaptureDock({
    cardScale: settings.captureCardScale,
    enabled: settings.captureToDock,
    preview: settings.capturePreview,
    stageRef: videoRef,
    storageScope,
  });
  const { capture, capturing, handleHoverFrameGrabberReady } = useFrameCapture(
    videoRef,
    onCapture,
    captureDock,
    mediaGate.waitReady,
  );

  /**
   * 选集快捷键（`L`）与控制栏的先亮后开：时序在 `useVideoOverlays` 里，
   * 这里拿到的是已经排好序的开合动作。
   */

  /** 空格 / 按钮共用：视频还没解出画面时按了不动 */
  const togglePlay = useCallback(() => {
    const element = videoRef.current;

    /* 懒加载还没挂地址：这一下只记「要播」，等这一片就绪再真的放起来 */
    if (!element || mediaGate.takeIdle(element, true)) {
      return;
    }

    if (element.paused) {
      void element.play().catch(() => undefined);

      return;
    }

    element.pause();
  }, [mediaGate]);

  /** 删除确认开着期间先暂停；取消后按原来的状态恢复：之前就在放才继续放 */
  const { pauseForDelete } = useDeletePause({ blocked, videoRef });
  /** 只有点图标打开的才是坞窗口径；页面点开接管的按页面窗算（翻篇切页面列表、方括号照常） */
  const dockWindow = useDockWindowFromIcon(dockOrigin);

  /** 关窗：先退出整屏全屏，再真正关闭，避免弹窗没了页面还停在全屏 */
  const requestClose = () => {
    if (document.fullscreenElement === null) {
      onClose();

      return;
    }

    void exit().then(onClose);
  };

  if (activeItem === null) {
    return null;
  }

  /**
   * 请求删除当前视频：删除确认层会盖住画面，先把片子停下来；
   * 取消后若是我们停的，再续上（原本就是暂停的保持不变）。
   */
  const requestDelete = () => {
    pauseForDelete();
    onRequestDelete?.(activeItem.id);
  };

  /** 二次确认层与上层的删除确认同一口径：任一层开着，底下整组键位与焦点都收掉 */
  const interactionBlocked = blocked;

  /**
   * header 的业务操作：编辑（重命名）与删除交给 `VideoHeaderActions` 排成一组，
   * 外壳再把这组排在全屏 / 收坞 / X 之前，于是它自然落在「整屏全屏」左边。
   */
  const headerActions = (
    <VideoHeaderActions
      onRequestDelete={onRequestDelete ? requestDelete : null}
      onRequestEdit={
        onRequestEdit
          ? () => onRequestEdit(activeItem.id, activeItem.name)
          : null
      }
    />
  );
  const hasHeaderActions = Boolean(onRequestEdit || onRequestDelete);

  const previousItem = index > 0 ? items[index - 1] : null;
  const nextItem = index < items.length - 1 ? items[index + 1] : null;
  /**
   * `←` / `→` 归谁：程序坞窗只在播放中或全屏时归媒体，暂停且非全屏时让回切坞窗口；
   * 页面窗仍按设置。
   */
  const seekEnabled = dockWindow
    ? playing || paintedFullscreen
    : settings.arrowMode === 'seek';
  /** 方括号键位提示：坞窗里没有这套键，返回空串 */
  const bracketHint = (keys: string) => (dockWindow ? '' : `（${keys}）`);
  /** 方向键快进时翻篇只剩方括号；tooltip 跟着改口径 */
  const navShortcutHint =
    settings.arrowMode === 'seek' ? '[ · ]' : '[ / ← · ] / →';
  /**
   * 控制栏那两颗箭头按已存的 `arrowMode`：页面窗与实体方向键同一套去向；
   * 程序坞窗的实体方向键按播放 / 全屏与否切换，这两颗箭头仍按这条（设置里没有这一项可改）。
   */
  const stepSeek = settings.arrowMode === 'seek';
  /** 翻篇与选集点选都直接走 `onSelect`：切换序号由 `usePreviewList` 统一加，这里不再包一层 */
  const navBackward = previousItem ? () => onSelect(previousItem.id) : null;
  const navForward = nextItem ? () => onSelect(nextItem.id) : null;
  const stepBackward = stepSeek ? () => seekBy('backward') : navBackward;
  const stepForward = stepSeek ? () => seekBy('forward') : navForward;
  const stepPreviousLabel = stepSeek
    ? `后退 ${settings.seekStep} 秒（←）`
    : `上一个视频${bracketHint('[')}`;
  const stepNextLabel = stepSeek
    ? `前进 ${settings.seekStep} 秒（→）`
    : `下一个视频${bracketHint(']')}`;
  /**
   * 只有普通窗才按片源比例收框：网页全屏 / 整屏全屏要的就是铺满屏幕，
   * 屏幕比例由设备定，收框反而在屏幕边上留一圈弹窗底。
   */
  const aspectFrame = !paintedFullscreen;
  /** 框按哪一支的比例收：可见的是锚点就用它自己记着的那个 */
  const frameAspect =
    anchor.visible && anchorAspect !== null ? anchorAspect : videoAspect;

  /** 控制栏右侧那组业务按钮：两支播放器共用同一份，只有可见的那支真的挂出来 */
  const footerActions = (
    <VideoFooterActions
      activeId={activeItem.id}
      capturing={capturing}
      dockWindow={dockWindow}
      episodeOpen={episodeOpen}
      externalApp={externalApp}
      items={items}
      onCapture={
        onCapture ? () => void capture(settings.captureDir) : undefined
      }
      onEpisodeChangeOpened={setEpisodeOpen}
      onOpenExternal={
        onOpenExternal ? () => onOpenExternal(activeItem.id) : undefined
      }
      onPickDir={onPickDir}
      onSelect={onSelect}
      onSettingsChangeOpened={setSettingsOpen}
      onToggleViewportFullscreen={toggleViewportFullscreen}
      popoverZIndex={popoverZIndex}
      settings={settings}
      settingsOpen={settingsOpen}
      settingsSetters={settingsSetters}
      tipDark
      viewportFullscreen={viewportFullscreen}
    />
  );

  /** 播放器控制栏的两颗箭头：seek / 翻篇两种语义由调用方给 */
  const playerNav = {
    nextLabel: stepNextLabel,
    onNext: stepForward,
    onPrevious: stepBackward,
    previousLabel: stepPreviousLabel,
  };

  /**
   * 程序坞描述：整个目录与当前段都进快照，换页 / 刷新后仍能重开；
   * 业务弹层与删除确认开着时不让收；全屏时允许收，收起前由 `beforeMinimize` 先退全屏。
   */
  const dock = createVideoDock({
    activeId: activeItem.id, disabled: blocked || settingsOpen || episodeOpen,
    externalApp, items, origin: dockOrigin, storageScope, surfaceId: dockId,
    title: activeItem.name,
  });

  /*
   * header 是浮层：设置面板 / 删除确认开着时暂停唤出，免得面板跟着 header 一起藏起来；
   * 其余时候打开即收起、鼠标一动浮出、静止 1s 收起（`FreeModal` 的 `headerOverlay`）。
   * 控制栏（footer）是同一套节奏（打开即收起、指针一动浮出、静止 1s 收起，暂停也收），
   * 两层跟着同一片指针活动一起浮出、一起收掉。
   * 指针停在控制栏（footer）上不算「想唤出 header」：在上面挪指针只是想操作播放，
   * 不该把标题栏顶出来——由 `ignoreSelector` 圈掉，指针回到画面才浮出。
   */
  return (
    <FreeModal
      beforeMinimize={beforeMinimize}
      closeOnEscape={!settingsOpen && !interactionBlocked}
      closeOnSpace={
        settings.spaceMode !== 'play' && !settingsOpen && !interactionBlocked
      }
      contentClassName={cx(
        paintedFullscreen && styles.viewportFullscreen,
        aspectFrame && styles.contentAspect,
      )}
      contentStyle={{ '--video-aspect': String(frameAspect) } as CSSProperties}
      dock={dock}
      /*
       * 整屏全屏与其它弹窗同一套位置：外壳 header 那颗图标按钮（`FreeModal` 画，与收坞按钮同一组），
       * 控制栏不再另画一颗——两处各画一颗时图标与落点都不一致。`F` 与双击画面仍走这一份状态；
       * 网页全屏是「框体铺满视口」，留在控制栏。
       */
      fullscreen={{
        active: fullscreen,
        onToggle: toggleBrowserFullscreen,
        reportActive: fullscreen || viewportFullscreen,
        /* 整屏里 Esc 被浏览器吃掉：外壳按这个计数按 Esc 口径收场（设置面板开着时这一下不关窗） */
        userExitTick,
      }}
      headerActions={hasHeaderActions ? headerActions : undefined}
      headerOverlay={{
        ignoreSelector: VIDEO_CONTROLS_SELECTOR,
        suspended: settingsOpen || blocked,
      }}
      innerClassName={paintedFullscreen ? styles.innerFullscreen : undefined}
      keepMounted={keepMounted}
      /* 列表快捷键（`L`）：控制栏藏着时先把它亮出来，落位后再开选集（时序在 `useVideoOverlays`） */
      listToggle={{ onToggle: toggleEpisodeList }}
      media={{
        onTogglePlay: settings.spaceMode === 'play' ? togglePlay : undefined,
      }}
      nav={{
        index: index + 1,
        onNext: nextItem ? () => onSelect(nextItem.id) : null,
        onPrevious: previousItem ? () => onSelect(previousItem.id) : null,
        shortcutHint: dockWindow ? '' : navShortcutHint,
        total: items.length,
      }}
      onCapture={
        onCapture ? () => void capture(settings.captureDir) : undefined
      }
      onClose={requestClose}
      onRequestDelete={onRequestDelete ? requestDelete : null}
      /* 程序坞窗在播放中 / 全屏时由媒体吃方向键，暂停时让回切坞窗口；页面窗按设置 */
      onSeek={seekEnabled ? seekBy : undefined}
      opened={opened}
      overlayTone="dark"
      /* 空格去向由本窗设置决定：翻到坞外也不改口径，不因图标 hover 态切去装回 */
      restoreOwnerOnSpace={false}
      shortcutsEnabled={!interactionBlocked && !settingsOpen}
      size="min(1600px, 90vw)"
      /* 「关闭弹窗」与行尾 X 同一口径：已收录的窗连坞里那条一起移除，不是收回 */
      spaceAction={settings.spaceMode === 'quit' ? 'close' : 'dismiss'}
      tipDark
      title={activeItem.name}
      trapFocus={!interactionBlocked}
    >
      <div className={styles.stage}>
        <PreviewSwitch
          enabled={opened}
          index={index}
          onSwitchingChange={setSwitching}
          switchKey={activeItem.id}
        >
          {/*
            锚点那支（自己那条）：翻走时只藏起来——`<video>` 留在 DOM 里，已解出的元数据与缓冲
            都还在，切回来直接接着看，不再「正在读取视频…」。藏起来的那支暂停、不出控制栏、不挂探针。
          */}
          {anchorItem === null ? null : (
            <div
              className={cx(
                styles.playerLayer,
                !anchor.visible && styles.playerLayerHidden,
              )}
            >
              <FreeVideo
                actions={anchor.visible ? footerActions : undefined}
                detached={!anchor.visible}
                expanded={paintedFullscreen}
                hideControlsOnSelector={MODAL_HEADER_SELECTOR}
                key={anchorItem.id}
                lazyLoad={lazyLoad}
                /* 放行只认可见那一支：翻走的锚点别跟着读一遍盘，切回来再看它要不要读 */
                loadRequest={anchor.visible && mediaGate.loadRequest}
                nav={anchor.visible ? playerNav : undefined}
                onAspectChange={setAnchorAspect}
                onCloseOverlay={closeOverlay}
                /* 只有露出来的那一支说得清控制栏此刻亮没亮 */
                onControlsVisibleChange={anchor.visible ? onControlsVisibleChange : undefined}
                onDoubleClick={blocked ? undefined : toggleBrowserFullscreen}
                onHoverFrameGrabberReady={anchor.visible ? handleHoverFrameGrabberReady : undefined}
                onMediaReady={() => mediaGate.handleReady('own')}
                /* 露出来的那一支才报播放态：藏着的那支停住时不该把别人的状态改掉 */
                onPlayingChange={anchor.visible ? reportPlaying : undefined}
                onProgress={anchorResume.reportProgress}
                overlayOpen={overlayOpen}
                poster={anchorItem.poster}
                previewEnabled={settings.hoverPreview}
                previewScale={settings.previewScale / 100}
                resume={anchorResume.resume}
                src={anchorItem.src}
                tipDark
                videoRef={anchor.visible ? videoRef : undefined}
              />
            </div>
          )}
          {/* 翻到的别的视频：每次换一支新的（这片本来就要读一遍），锚点那支原地留着 */}
          {anchorItem !== null && anchor.visible ? null : (
            <div className={styles.playerLayer}>
              <FreeVideo
                actions={footerActions}
                deferLoading={switching}
                expanded={paintedFullscreen}
                hideControlsOnSelector={MODAL_HEADER_SELECTOR}
                key={activeItem.id}
                lazyLoad={lazyLoad}
                loadRequest={mediaGate.loadRequest}
                nav={playerNav}
                onAspectChange={setVideoAspect}
                onCloseOverlay={closeOverlay}
                onControlsVisibleChange={onControlsVisibleChange}
                onDoubleClick={blocked ? undefined : toggleBrowserFullscreen}
                onHoverFrameGrabberReady={handleHoverFrameGrabberReady}
                onMediaReady={() => mediaGate.handleReady('other')}
                onPlayingChange={reportPlaying}
                onProgress={reportProgress}
                overlayOpen={overlayOpen}
                poster={activeItem.poster}
                previewEnabled={settings.hoverPreview}
                previewScale={settings.previewScale / 100}
                resume={resume}
                src={activeItem.src}
                tipDark
                videoRef={videoRef}
              />
            </div>
          )}
        </PreviewSwitch>
        <PreviewCounter index={index + 1} tick={switchTick} total={items.length} />
      </div>
    </FreeModal>
  );
};

export default VideoPreviewModal;
