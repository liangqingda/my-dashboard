/**
 * 播放器的契约：只负责把给定地址播出来；与预览容器（弹窗、页面）互不依赖。
 */

import type { ReactNode, RefObject } from 'react';

/**
 * 控制栏里的两颗箭头：动作与文案都由调用方给——「翻篇」与「快进 / 后退」
 * 是同一对箭头（视频预览里跟着方向键去向的设置切换），播放器不判断语义。
 * 一端到头时传 `null`，那一侧的箭头置灰。
 */
export type FreeVideoNav = {
  /** 左边那颗箭头的动作；`null` 表示到头 */
  onPrevious: (() => void) | null;
  /** 右边那颗箭头的动作；`null` 表示到头 */
  onNext: (() => void) | null;
  /** 左边箭头的文案（aria-label 与 tip 同句），默认「上一个视频」 */
  previousLabel?: string;
  /** 右边箭头的文案，默认「下一个视频」 */
  nextLabel?: string;
};

/** 悬停帧快照：有悬停预览时给一张 PNG data URL（尽力按视频原始尺寸），否则 `null` */
export type HoverFrameGrabber = () => Promise<string | null>;

/**
 * 上次离开时的续播点：由调用方从自己的会话记忆里读出来交给播放器。
 * 时间与**那一次的片源时长**一起给——本次解出的时长对不上，就是同一路径换了另一个文件，
 * 播放器据此放弃续播，不把旧进度套到新片子上。
 */
export type FreeVideoResume = {
  /** 上次离开时的秒数 */
  time: number;
  /** 上次那一片的时长（秒）：只用来核对是不是同一个文件 */
  duration: number;
};

/** 播放器入参 */
export type FreeVideoProps = {
  /** 视频地址 */
  src: string;
  /**
   * 封面图：解出首帧之前由 `<video>` 摆着的那张（调用方通常给网格的缩略图）。
   * 给了就不会先黑底转圈——画面位置一直有东西，加载提示只是压在它上面。
   */
  poster?: string;
  /** 视频元素引用：外部要取当前帧、从键盘驱动播放时传；与组件内部 ref 合并 */
  videoRef?: RefObject<HTMLVideoElement | null>;
  /**
   * 续播点：解出元数据后跳到这一处，只在这一次挂载里生效一次。
   * 存哪儿归调用方（本项目的视频预览只记在会话内存里，刷新即丢）；播放器不写任何存储。
   */
  resume?: FreeVideoResume;
  /**
   * 进度回报：`timeupdate` 与续播跳转时各回调一次（秒数 + 本次片源时长，时长不可用时给 `0`）。
   * 播放器只报数，不判断「值不值得记」——太靠前 / 太靠后怎么处理由调用方定。
   */
  onProgress?: (seconds: number, duration: number) => void;
  /**
   * 就绪回报：元数据到位、可以播了才回调（`loadedmetadata` / `loadeddata` / `canplay` 各一次，
   * 调用方按幂等处理）。只给「这一片到底能不能直接播」，不夹带进度；
   * 容器拿它区分「实例还活着」与「实例已经热了」——后者才是「点开即播」。
   */
  onMediaReady?: () => void;
  /** 翻篇：给了就画在控制栏里、播放键两侧；不传则控制栏没有这两颗箭头 */
  nav?: FreeVideoNav;
  /**
   * 进度条悬停预览的帧图大小：占视频画面宽度的比例（0.3–0.9），不传用 60%。
   * 越界值在这里夹回区间，调用方可以放心传。
   */
  previewScale?: number;
  /**
   * 控制栏下层右侧的操作组（选集、截图、外部打开、设置、全屏这类业务按钮）：
   * 播放器只在进度条下方右侧给一个插槽，按钮与弹层的归属全在调用方；不传则下层只有播放区。
   */
  actions?: ReactNode;
  /**
   * 是否有上层业务弹层（选集、设置这类）开着。开着时点画面只收弹层、不切播放；
   * 弹层归属在调用方，播放器只按这个信号决定点画面要不要动播放。
   */
  overlayOpen?: boolean;
  /**
   * 报告片源宽高比（宽 / 高）：解出元数据时回调一次。
   * 播放器自己只用它算悬停预览帧的尺寸；预览容器还要按它决定「框做多大」——
   * 视频预览弹窗据此把正文框收成同比例，画面正好填满、上下不再留黑底。
   */
  onAspectChange?: (aspect: number) => void;
  /**
   * 画面是否已经铺开（整屏全屏 / 网页全屏）：只用来把播放键与前后箭头的**图标**放大一档，
   * 按钮盒子与间距都不动（大屏上图标不跟着放大就显得太小）。默认 `false`。
   */
  expanded?: boolean;
  /** 关闭当前开着的业务弹层：点画面且 `overlayOpen` 时先收弹层，不再切播放 */
  onCloseOverlay?: () => void;
  /**
   * 双击画面的动作（播放器不知道具体做什么，视频预览里是切整屏全屏）。
   * 给了才区分单击 / 双击：单击切播放会等一个双击窗口，第二下到来就把这次播放 / 暂停作废，
   * 双击只执行这里给的动作；不给则点画面立刻切播放、双击什么都不做。
   */
  onDoubleClick?: () => void;
  /**
   * 交出「取此刻悬停预览那一帧」的函数：截图时优先用它，拿到的是全分辨率原图，
   * 不是浮层里那张缩小过的缩略帧。悬停帧收起时回调 `null`，调用方自己退回当前播放帧。
   */
  onHoverFrameGrabberReady?: (grabber: HoverFrameGrabber | null) => void;
  /**
   * 另一层 chrome（预览弹窗的浮层 header 这类）的选择器：指针落到它上面时控制栏**立即**收起。
   * 与「指针进控制栏时 header 立即收起」对成一组——指针只在其中一层时，另一层不该还挂在画面上。
   */
  hideControlsOnSelector?: string;
  /** 附加 class，只用来补外部布局 */
  className?: string;
  /** 控制栏内所有 tip 固定深底浅字、不随主题反转：媒体画面上的提示用 */
  tipDark?: boolean;
};
