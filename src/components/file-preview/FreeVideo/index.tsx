/**
 * 视频播放器：`<video>` + 项目自己的控制栏（翻篇 / 播放 / 进度 / 时间 / 静音与音量）。
 *
 * 与「在哪预览」无关：调用方给一个地址就能播，不读路由、不弹窗、不做全屏与列表；
 * 需要取当前帧或从外部驱动播放时传 `videoRef`，组件会与内部 ref 合并后交给 `<video>`。
 *
 * 不用浏览器自带 `controls`：原生控制栏样式跟着系统走，且自带一个「网页元素全屏」按钮，
 * 与整屏预览的交互不是同一件事。
 *
 * 控制栏跟画面走：与浮层 header 同一套节奏——打开即收起态，指针一动浮出、静止 1s 收起，
 * 指针停在控制栏上时始终显示；暂停 / 播完也照常收起，不再常驻挡画面。
 *
 * 点画面：单击切播放 / 暂停；传了 `onDoubleClick` 才接管双击——单击让位一个双击窗口，
 * 第二下到来就把这次播放 / 暂停作废，双击只执行调用方的动作（视频预览里是切整屏）。
 *
 * 进度条悬停预览：帧图按指针位置现抽（见 `hooks/use-video-frames`）。预览框宽度取
 * 视频**画面实际显示区域**的 `previewScale`（默认 60%，不是舞台宽度，竖屏视频两侧黑边不算在内），
 * 高度按画面比例算并受舞台高度约束；帧图分辨率跟着预览框 × 设备像素比走，窗口越大越清。
 *
 * 换片由调用方用 `key` 重挂（每个视频一个实例），不在这里监听 `src` 变化清状态。
 *
 * 读盘只跑一条主线：打开视频的那一刻不挂抽帧探针（等主画面就绪 + 一档延迟），
 * 卸载时两路流都主动断掉——连翻几条时既不会成倍占盘，也不会留下在途 Range 请求排队。
 * 主画面自己打开时也只取元数据，播到哪、拖到哪再按 Range 拉那一段；续播点由调用方通过
 * `resume` 交进来（元数据到位后跳一次），进度经 `onProgress` 报回去，播放器不碰任何存储。
 *
 * 懒加载（`lazyLoad`）：不挂地址、不读盘，只摆封面与中央播放键，第一次真要画面才放行
 * （点画面 / 控制栏播放键自己放行，其余入口由调用方翻 `loadRequest`）；
 * 程序坞的保活实例收坞时由调用方留着那次放行，元素仍带着原来那段缓冲。
 */

import { useEffect, useRef, useState } from 'react';
import { IconAlertTriangleFilled } from '@tabler/icons-react';
import { Loader } from '@mantine/core';
import { useMergedRef } from '@mantine/hooks';

import { useSingleOrDoubleClick } from '@/hooks/useSingleOrDoubleClick';
import { cx } from '@/utils/cx';

import {
  CONTROLS_HIDE_DELAY,
  IDLE_PLAY_ICON_SIZE,
  LOADING_HINT_DELAY,
  SEEK_PREVIEW_DPR_CAP,
  SEEK_PREVIEW_SCALE_DEFAULT,
  VIDEO_FALLBACK_ASPECT,
} from './constants';
import { useControlsVisibility } from './hooks/use-controls-visibility';
import { useFrameProbe } from './hooks/use-frame-probe';
import { useHoverFrameGrabber } from './hooks/use-hover-frame-grabber';
import { useLoadingHint } from './hooks/use-loading-hint';
import { usePreviewSize } from './hooks/use-preview-size';
import { useVideoElement } from './hooks/use-video-element';
import { useVideoFrames } from './hooks/use-video-frames';
import PlayerPlayIcon from './PlayerIcons/PlayerPlayIcon';
import VideoControls from './VideoControls';
import VideoVolumeControl from './VideoVolumeControl';
import type { FreeVideoProps } from './types';

import styles from './index.scss';

/** 播放状态：loading 还没解出画面，ready 可播，error 浏览器解不了 */
type PlayerStatus = 'loading' | 'ready' | 'error';

const FreeVideo = ({
  actions,
  className,
  detached = false,
  deferLoading = false,
  expanded = false,
  hideControlsOnSelector,
  lazyLoad = false,
  loadRequest = false,
  nav,
  onCloseOverlay,
  onDoubleClick,
  onHoverFrameGrabberReady,
  onMediaReady,
  onFrameReadyChange,
  onControlsVisibleChange,
  onPlayingChange,
  onProgress,
  overlayOpen = false,
  poster,
  previewEnabled = true,
  previewScale = SEEK_PREVIEW_SCALE_DEFAULT,
  resume,
  src,
  tipDark = false,
  title,
  videoRef,
}: FreeVideoProps) => {
  const ownRef = useRef<HTMLVideoElement | null>(null);
  /** 舞台引用：预览框尺寸按它和视频画面比例算 */
  const stageRef = useRef<HTMLDivElement | null>(null);
  /** 抽帧探针：不进画面、不接指针，只给进度条悬停预览取帧 */
  const probeRef = useRef<HTMLVideoElement | null>(null);
  /**
   * 弹层开着时在画面上按下的手势：外部弹层常在 `mousedown` 阶段先关掉（点外判定走
   * mousedown），等 `click` 落到画面时 `overlayOpen` 已经翻成 false，再判状态就会误切播放。
   * 所以在按下这一刻先记下「这次点击是来收弹层的」，click 时按这个手势判断。
   */
  const overlayDismissGestureRef = useRef(false);
  const mergedRef = useMergedRef(ownRef, videoRef);
  /**
   * 懒加载：打开那一刻不挂地址、不读盘，只摆封面与中央播放键。
   * 放行有两条口子——组件自己（点画面 / 控制栏播放键）与调用方经 `loadRequest`，
   * 两处取「或」；放行后不再回头，这一支元素的生命周期里只有「没开始」与「已开始」两档。
   */
  const [selfLoadRequested, setSelfLoadRequested] = useState(false);
  const loadMedia = !lazyLoad || loadRequest || selfLoadRequested;
  /** 还没地址时按下的播放：等地址挂上再补这一下，用户那一下不落空 */
  const pendingPlayRef = useRef(false);
  const [status, setStatus] = useState<PlayerStatus>('loading');
  /**
   * 转圈提示防抖：本地视频再次打开时元数据很快就到，提示闪一下反而像「又重载了一次」；
   * 真的超过 `LOADING_HINT_DELAY` 还没就绪才显示。
   */
  /**
   * 转圈提示防抖：本地视频再次打开时元数据很快就到，提示闪一下反而像「又重载了一次」；
   * 真的超过 `LOADING_HINT_DELAY` 还没就绪才显示。换块滑动期间（`deferLoading`）整段压住，
   * 放开时若还在读盘就直接出，不再重新等一遍防抖。
   */
  const loadingHint = useLoadingHint(
    status === 'loading' && loadMedia,
    LOADING_HINT_DELAY,
    deferLoading,
  );
  const [buffering, setBuffering] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  /** 视频画面比例：竖屏 / 宽幅视频的预览框高矮靠它 */
  const [videoAspect, setVideoAspect] = useState(VIDEO_FALLBACK_ASPECT);
  /** 视频元素上的播放 / seek / 音量动作与事件同步，收在 `use-video-element` */
  const videoElement = useVideoElement({
    elementRef: ownRef,
    onAspect: setVideoAspect,
    onBuffering: setBuffering,
    onCurrentTime: setCurrentTime,
    onDuration: setDuration,
    onMuted: setMuted,
    onPlaying: (playing) => {
      setPlaying(playing);
      onPlayingChange?.(playing);
    },
    onProgress,
    onReady: () => {
      setStatus('ready');
      setBuffering(false);
      onMediaReady?.();
    },
    onFrameReady: (ready) => {
      onFrameReadyChange?.(ready);
    },
    onStatus: setStatus,
    onVolume: setVolume,
    resume,
  });

  /*
   * 只留解码、不出画面（`detached`）：藏起来的那一刻停住，别在另一个视频播着的时候出声。
   * 元素与状态都不动——再露出来时它仍是说好的那支、那个进度。
   */
  useEffect(() => {
    if (detached) {
      ownRef.current?.pause();
    }
  }, [detached]);

  /** 预览框尺寸：跟着舞台与视频比例变化（量矩形与重算在 hook 里） */
  const previewSize = usePreviewSize({
    aspect: videoAspect,
    scale: previewScale,
    stageRef,
  });
  /**
   * 控制栏显隐：与浮层 header 同一节奏，指针静止一会儿收起（暂停 / 播完也一样）；
   * 设置 / 选集面板开着时按住不收起——面板是 portal，指针移进去就离开了播放器。
   * `hideControlsOnSelector` 是反向的一半：指针跑到浮层 header 上，控制栏当场收起。
   */
  const {
    enterControls,
    leaveControls,
    leavePlayer,
    reveal,
    visible: controlsVisible,
  } = useControlsVisibility(CONTROLS_HIDE_DELAY, {
    hideOnSelector: hideControlsOnSelector,
    suspended: overlayOpen,
  });

  /**
   * 控制栏显隐另报一份给调用方：键盘唤出选集这类「指针没动、但得先让 chrome 出面」的场景要读它，
   * 才不用白等一个过渡。播放与显隐互不干扰，各报各的。
   */
  useEffect(() => {
    onControlsVisibleChange?.(controlsVisible);
  }, [controlsVisible, onControlsVisibleChange]);

  /** 帧图最长边：预览框宽 × 设备像素比（封顶 2 倍），窗口越大帧图越清 */
  const frameLongestEdge = Math.round(
    previewSize.width * Math.min(window.devicePixelRatio, SEEK_PREVIEW_DPR_CAP),
  );
  /*
   * 抽帧探针的地址晚一步才挂（主画面就绪 + `PROBE_ARM_DELAY`），卸载时两路流一起断：
   * 打开视频的那一刻只有主视频一路读盘，连翻几条也不会有第二条整份流抢盘。
   */
  const { arm: armProbe, probeSrc } = useFrameProbe({
    probeRef,
    ready: status === 'ready',
    src,
    videoRef: ownRef,
  });
  /** 探针地址：藏起来的那一支不抽帧，也不该再挂一条流占着读盘；关掉悬停预览同理 */
  const probeSrcValue =
    detached || !previewEnabled || probeSrc === '' ? undefined : probeSrc;
  const { failed: framesFailed, grabFrame, requestFrame } = useVideoFrames({
    frameLongestEdge,
    onDemand: armProbe,
    probeRef,
    sourceRef: ownRef,
    src: probeSrc,
  });

  /** 悬停帧快照：截图优先存它（全分辨率），悬停收起后交回 `null` */
  const { handlePreviewFrameChange } = useHoverFrameGrabber({
    grabFrame,
    onReady: onHoverFrameGrabberReady,
  });

  /** 播放 / 暂停：用户手势里调用，失败（编码不支持）由 error 事件接管 */
  const togglePlay = () => {
    /* 懒加载还没挂地址：这一下只当「要播」，地址挂上后由下面那个 effect 真的放起来 */
    if (!loadMedia) {
      pendingPlayRef.current = true;
      setSelfLoadRequested(true);

      return;
    }

    videoElement.togglePlay();
  };

  /* 懒加载起播：地址已挂上，之前按下的那一下播放在这里补回来（`play()` 会等到能播为止） */
  useEffect(() => {
    const element = ownRef.current;

    if (!loadMedia || element === null || !pendingPlayRef.current) {
      return;
    }

    pendingPlayRef.current = false;
    void element.play().catch(() => undefined);
  }, [loadMedia]);

  /**
   * 单击 / 双击的区分：给了双击动作（视频预览里是切整屏全屏）时，单击切播放要等一个双击窗口，
   * 第二下到来就把这次播放 / 暂停作废——双击只换尺寸，不闪一下播放态。
   * 没给双击动作就整组不启用，点画面立刻切播放。
   */
  const {
    onClick: clickStage,
    onDoubleClick: doubleClickStage,
  } = useSingleOrDoubleClick(togglePlay, () => onDoubleClick?.());

  /**
   * 点画面：有业务弹层开着时先收弹层、不切播放；否则才是播放 / 暂停。
   * 手势在指针按下那一刻记下：弹层可能在按下阶段先被点外判定关掉，
   * click 时再读 `overlayOpen` 已经是关着的状态，会误判成普通点击切播放。
   */
  const handleVideoPointerDown = () => {
    overlayDismissGestureRef.current = overlayOpen;
  };

  const handleVideoClick = () => {
    const dismissGesture = overlayDismissGestureRef.current;

    overlayDismissGestureRef.current = false;

    if (dismissGesture || overlayOpen) {
      onCloseOverlay?.();

      return;
    }

    if (onDoubleClick === undefined) {
      togglePlay();

      return;
    }

    clickStage();
  };

  /** 拖进度条：连续 seek，时间文本跟着走，不等 `timeupdate` */
  const seek = (seconds: number) => videoElement.seek(seconds);

  /** 音量：调到非零时自动取消静音（用户拉音量就是想听见） */
  const changeVolume = (next: number) => videoElement.changeVolume(next);

  /** 静音开关 */
  const toggleMute = () => videoElement.toggleMute();

  return (
    <div
      className={cx(styles.player, className)}
      onPointerLeave={leavePlayer}
      onPointerMove={reveal}
    >
      <div className={styles.stage} ref={stageRef}>
        <video
          className={styles.video}
          disablePictureInPicture
          onCanPlay={videoElement.handleCanPlay}
          onClick={handleVideoClick}
          onDoubleClick={onDoubleClick === undefined ? undefined : doubleClickStage}
          onEnded={videoElement.handlePause}
          onError={videoElement.handleError}
          onLoadedData={videoElement.handleLoadedData}
          onLoadedMetadata={videoElement.handleLoadedMetadata}
          onPause={videoElement.handlePause}
          onPlaying={videoElement.handlePlaying}
          onPointerDown={handleVideoPointerDown}
          onTimeUpdate={videoElement.handleTimeUpdate}
          onVolumeChange={videoElement.handleVolumeChange}
          onWaiting={videoElement.handleWaiting}
          playsInline
          poster={poster}
          /*
           * 只取元数据：打开那一刻不把整片顺序拉一遍（本地几 GB 的片子以前 `auto` 会读掉一大段），
           * 播到哪、拖到哪再按 Range 拉那一段。就绪判定看 `loadedmetadata`，所以封面与时长先出来，
           * 首帧随播放解出——加载提示不会一直挂到用户手动开播。
           * 懒加载（`lazyLoad`）连这一趟也不发：地址迟到放行那一刻才挂，`preload="none"` 让它先什么都不取。
           */
          preload={loadMedia ? 'metadata' : 'none'}
          ref={mergedRef}
          src={loadMedia ? src : undefined}
        />
        {/*
          还没开始读（懒加载收起态）：封面照常摆着，中间给一颗播放键——
          这里没有转圈，因为根本没有在读；点画面、控制栏播放键、空格都从这里起播。
        */}
        {loadMedia ? null : (
          <div className={styles.idle}>
            <PlayerPlayIcon size={IDLE_PLAY_ICON_SIZE} />
          </div>
        )}
        {loadingHint && !detached ? (
          <div
            className={cx(
              styles.overlay,
              poster !== undefined && styles.overlayCovered,
            )}
          >
            <Loader color="gray" size="sm" />
            <span className={styles.overlayText}>正在读取视频…</span>
          </div>
        ) : null}
        {status === 'error' && !detached ? (
          <div className={styles.overlay}>
            <IconAlertTriangleFilled className={styles.errorIcon} size={28} />
            <span className={styles.overlayText}>
              无法播放这个视频：浏览器不支持该文件格式或编码
            </span>
          </div>
        ) : null}
        {buffering && status === 'ready' && !detached && !deferLoading ? (
          <div className={styles.overlay}>
            <Loader color="gray" size="sm" />
          </div>
        ) : null}
      </div>

      {/*
        控制栏浮层：收起只是淡出下移、不接收指针（不移出流，画面尺寸不跟着跳）。
        `data-video-controls` 是给调用方的位置标记（选择器见 `VIDEO_CONTROLS_SELECTOR`）：
        外层浮层 header 据此不把「在控制栏上挪指针」当成想唤出它。
      */}
      <div
        className={cx(
          styles.controlsLayer,
          (!controlsVisible || detached) && styles.controlsLayerHidden,
        )}
        data-video-controls=""
        onPointerEnter={enterControls}
        onPointerLeave={leaveControls}
      >
        <VideoControls
          actions={
            <>
              <VideoVolumeControl
                enabled={status === 'ready'}
                muted={muted}
                onToggleMute={toggleMute}
                onVolumeChange={changeVolume}
                tipDark={tipDark}
                volume={volume}
              />
              {/* 藏起来的那一支不出控制栏：业务按钮组不挂，免得同一组按钮在 DOM 里留两份 */}
              {detached ? null : actions}
            </>
          }
          currentTime={currentTime}
          duration={duration}
          /*
           * 还没放行加载（`!loadMedia`）不算 loading：这时控制栏要能用，播放键那一下就是「开始读」。
           * 放行之后才按原口径——解出画面之前禁用。
           */
          enabled={loadMedia ? status === 'ready' : true}
          expanded={expanded}
          framesAvailable={!framesFailed}
          nav={nav}
          onPreviewFrameChange={handlePreviewFrameChange}
          onSeek={seek}
          onTogglePlay={togglePlay}
          playing={playing}
          previewEnabled={previewEnabled}
          previewHeight={previewSize.height}
          previewWidth={previewSize.width}
          requestFrame={requestFrame}
          tipDark={tipDark}
          title={title}
        />
      </div>

      {/*
        抽帧探针：同源同地址的第二支 `<video>`，只按需 seek 取帧；
        1px + 透明 + 不接指针，看不见也不参与布局。用正在播的那支会把它 seek 走。
        地址**晚一步才挂**（主画面就绪后 `PROBE_ARM_DELAY`）：打开视频的那一刻只有主视频一路读盘，
        连翻几条也不会有第二条整份流抢盘；挂上后 `preload="metadata"` 只取元数据，
        真正要哪一帧时再按位置拉那一段——本地 Range 取一次只要几十毫秒，慢的是解码不是传输。
      */}
      <video
        aria-hidden="true"
        className={styles.frameProbe}
        preload="metadata"
        ref={probeRef}
        src={probeSrcValue}
        tabIndex={-1}
      />
    </div>
  );
};

export default FreeVideo;
