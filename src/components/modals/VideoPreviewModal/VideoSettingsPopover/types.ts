/**
 * 视频设置面板的契约：可改的偏好、目录选择与开合状态；
 * 值本身由弹窗持有并持久化，面板只负责回传。
 */

import type {
  CaptureCardScale,
  VideoArrowMode,
  VideoSpaceMode,
} from '../constants';

/** 设置面板的入参 */
export type VideoSettingsPopoverProps = {
  /** ← / → 的去向 */
  arrowMode: VideoArrowMode;
  /** 截图目录；空串表示默认（桌面） */
  captureDir: string;
  /** 截图后是否把这一张显示出来（默认开：居中卡片 + 飞进置物架） */
  capturePreview: boolean;
  /** 截图后是否把这一张收进置物架（默认开） */
  captureToShelf: boolean;
  /** 进架前毛玻璃卡片占播放器内容区的比例档位 */
  captureCardScale: CaptureCardScale;
  /** 进度条悬停时是否出帧预览图（默认开） */
  hoverPreview: boolean;
  /**
   * 这扇窗是置物架恢复出来的：← / → 播放中或全屏时快进 / 后退、暂停时切架窗口，
   * 设置里不出现「方向键」这一项；键位速查里 `[` / `]` 与 `⌘←` / `⌘→` 同列切架窗口
   * （架窗里方括号不翻篇）
   */
  shelfWindow?: boolean;
  /** 改方向键去向 */
  onArrowModeChange: (mode: VideoArrowMode) => void;
  /** 改截图目录；空串表示恢复默认 */
  onCaptureDirChange: (dir: string) => void;
  /** 改「截图后显示这一张」 */
  onCapturePreviewChange: (enabled: boolean) => void;
  /** 改「截图后加入置物架」 */
  onCaptureToShelfChange: (enabled: boolean) => void;
  /** 改进架卡片初始大小档位 */
  onCaptureCardScaleChange: (scale: CaptureCardScale) => void;
  /** 改「进度条悬停出帧预览」 */
  onHoverPreviewChange: (enabled: boolean) => void;
  /** 改悬停预览帧图大小（%） */
  onPreviewScaleChange: (percent: number) => void;
  /** 弹层开合 */
  onChangeOpened: (opened: boolean) => void;
  /** 调系统目录选择框选截图存放目录；返回 null 表示取消；不传则路径没有「选择目录」 */
  onPickDir?: () => Promise<string | null>;
  /** 改空格键去向 */
  onSpaceModeChange: (mode: VideoSpaceMode) => void;
  /** 改步长（秒） */
  onSeekStepChange: (seconds: number) => void;
  /** 是否展开 */
  opened: boolean;
  /** 悬停预览帧图大小（占视频画面宽度的百分比，30–90） */
  previewScale: number;
  /** 当前步长（秒） */
  seekStep: number;
  /** 空格键的去向 */
  spaceMode: VideoSpaceMode;
  /** 按钮与省略 tip 固定深底浅字、不随主题反转 */
  tipDark?: boolean;
  /** 弹层层级：放进置物架窗口（z-index 1000）时由调用方抬到窗口之上 */
  zIndex?: number;
};
