/**
 * 视频预览弹窗的常量：截图提示、设置项字段与默认值、快捷键清单。
 *
 * 偏好按「一个命名空间一个对象」存在 localStorage，字段名与编解码都在这里定一次；
 * 命名空间的页面标识由调用方传入（`storageScope`），本组件不写死是哪一页。
 */

import type { StoredFieldCodec } from '@/utils/local-storage';
import { createChoiceFieldCodec } from '@/utils/local-storage';

/** 截图成功通知的标题 */
export const CAPTURE_NOTICE_TITLE = '已保存截图';

/** 截图失败通知的标题 */
export const CAPTURE_FAILED_TITLE = '截图失败';

/** canvas 至少要解出一帧画面：`HAVE_CURRENT_DATA`。截图与懒加载的等待都按这一档判 */
export const READY_STATE_WITH_FRAME = 2;

/**
 * 等这一片能取帧的上限（毫秒）：懒加载时用户一打开就按截图，先把片子读起来再截；
 * 等不到就按原口径提示「还没解出画面」，不让按钮一直转圈。
 */
export const MEDIA_READY_TIMEOUT = 5000;

/** 偏好在 localStorage 里的能力名：拼成 `<页面标识>:video-preview` */
export const SETTINGS_CAPABILITY = 'video-preview';

/** 设置对象的字段名：改字段等于让已存的偏好失效，别随手改名 */
export const SETTINGS_FIELD = {
  arrowMode: 'arrowMode',
  captureCardScale: 'captureCardScale',
  captureDir: 'captureDir',
  capturePreview: 'capturePreview',
  captureToShelf: 'captureToShelf',
  hoverPreview: 'hoverPreview',
  previewScale: 'previewScale',
  seekStep: 'seekStep',
  spaceMode: 'spaceMode',
  viewportFullscreen: 'viewportFullscreen',
} as const;

/** 进度条悬停预览的帧图大小：默认占视频画面宽度的百分比 */
export const DEFAULT_PREVIEW_SCALE = 60;

/** 预览帧大小的下限（%）：再小帧内容就认不出来了 */
export const MIN_PREVIEW_SCALE = 30;

/** 预览帧大小的上限（%）：留一圈画面，不把视频整块盖住 */
export const MAX_PREVIEW_SCALE = 90;

/** 预览帧大小每次调整的步长（%） */
export const PREVIEW_SCALE_STEP = 5;

/** 预览帧大小的编解码：非数字 / 越界都夹回 30–90，脏值不会让浮层大到糊住画面 */
export const PREVIEW_SCALE_CODEC: StoredFieldCodec<number> = {
  decode: (value) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(MAX_PREVIEW_SCALE, Math.max(MIN_PREVIEW_SCALE, Math.round(value)))
      : DEFAULT_PREVIEW_SCALE,
  encode: (value) => value,
};

/** ← / → 的两种去向：快进 / 后退（默认）与翻篇 */
export const ARROW_MODES = ['seek', 'nav'] as const;

/** 方向键去向 */
export type VideoArrowMode = (typeof ARROW_MODES)[number];

/** 快进 / 后退的默认步长（秒） */
export const DEFAULT_SEEK_STEP = 10;

/** 步长下限（秒） */
export const MIN_SEEK_STEP = 1;

/** 步长上限（秒）：再大就不如直接拖进度条 */
export const MAX_SEEK_STEP = 600;

/**
 * 空格键的三种去向：播放 / 暂停（默认）、收进置物架、关闭弹窗。
 * 旧存值 `close`（原来指「收进置物架」）不在名单里，按不认识回落默认——语义已改，
 * 不做迁移（旧存值若沿用会静默变成「关闭弹窗」）。
 */
export const SPACE_MODES = ['play', 'shelf', 'quit'] as const;

/** 空格键去向 */
export type VideoSpaceMode = (typeof SPACE_MODES)[number];

/** 空格键去向的编解码：不认识的存值回落「播放 / 暂停」 */
export const SPACE_MODE_CODEC = createChoiceFieldCodec<VideoSpaceMode>(
  SPACE_MODES,
  'play',
);

/** 方向键去向的编解码：不认识的存值回落「快进 / 后退」 */
export const ARROW_MODE_CODEC = createChoiceFieldCodec<VideoArrowMode>(
  ARROW_MODES,
  'seek',
);

/** 步长的编解码：非数字 / 越界都夹回合法区间，脏值不会把进度条一次拖到片尾 */
export const SEEK_STEP_CODEC: StoredFieldCodec<number> = {
  decode: (value) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(MAX_SEEK_STEP, Math.max(MIN_SEEK_STEP, Math.round(value)))
      : DEFAULT_SEEK_STEP,
  encode: (value) => value,
};

/**
 * 截图目录的编解码：空串表示默认，默认落到桌面——
 * 具体落点由调用方的落盘接口解释。
 */
export const EXPORT_DIR_CODEC: StoredFieldCodec<string> = {
  decode: (value) => (typeof value === 'string' ? value : ''),
  encode: (value) => value,
};

/**
 * 「缺省即开」开关的编解码：**缺省即开**——没改过设置的人第一次用就该看到效果，
 * 只有用户显式关过才为 false（`FLAG_FIELD_CODEC` 的缺省是关，不适用于这几项）。
 * 悬停帧预览、截图后显示这一张、截图后加入置物架三项共用。
 */
export const DEFAULT_ON_CODEC: StoredFieldCodec<boolean> = {
  decode: (value) => value !== false,
  encode: (value) => value,
};

/**
 * 截图进架卡片初始占「播放器内容区」的三档比例（%）：
 * 30%（只作落点提示）、50%（默认，盖住画面一半）、70%（几乎铺满内容区）。
 */
export const CAPTURE_CARD_SCALES = [30, 50, 70] as const;

/** 截图进架卡片的初始大小档位 */
export type CaptureCardScale = (typeof CAPTURE_CARD_SCALES)[number];

/** 截图进架卡片默认档位：内容区的 50% */
export const DEFAULT_CAPTURE_CARD_SCALE: CaptureCardScale = 50;

/** 卡片档位的编解码：不认识的存值回落默认，脏值不会把卡片摆出画面 */
export const CAPTURE_CARD_SCALE_CODEC: StoredFieldCodec<CaptureCardScale> = {
  decode: (value) =>
    typeof value === 'number'
      ? (CAPTURE_CARD_SCALES.find((option) => option === value) ??
        DEFAULT_CAPTURE_CARD_SCALE)
      : DEFAULT_CAPTURE_CARD_SCALE,
  encode: (value) => value,
};

/** 设置弹层宽度：第一行步长 / 空格 / 方向键 / 开关四项 + 双列快捷键也要排得开 */
export const SETTINGS_PANEL_WIDTH = 620;
