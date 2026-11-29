/**
 * 视频预览的界面偏好：方向键去向、快进 / 后退步长、空格键去向、截图存放目录、
 * 截图后是否收进程序坞、进坞卡片的初始大小、进度条悬停预览帧图的大小。
 *
 * 各项同属一个 localStorage 命名空间（`<页面标识>:video-preview`），各写各的字段：
 * 改步长不会把已选的截图目录冲掉。页面标识由调用方给（`storageScope`），
 * 同一个组件挂到第二页时不该共用第一页的偏好。
 *
 * **同一份设置会被几扇窗同时读**：页面窗与它收进程序坞后的每一个恢复窗都挂着本 hook。
 * 存储只在挂载时读一次，所以改完一处要发一次页内广播，其余实例重读——否则开着的那几扇窗
 * 会各拿一份「挂载那一刻的旧值」，看起来像几套设置（存储里其实只有一套）。
 * 不跨标签页回读，理由与 `@/hooks/useStoredState` 相同。
 */

import { useCallback, useEffect, useState } from 'react';

import {
  FLAG_FIELD_CODEC,
  readStoredField,
  writeStoredField,
} from '@/utils/local-storage';
import { scopedStorageKey } from '@/utils/page-storage';

import {
  ARROW_MODE_CODEC,
  CAPTURE_CARD_SCALE_CODEC,
  CAPTURE_TO_DOCK_CODEC,
  EXPORT_DIR_CODEC,
  MAX_PREVIEW_SCALE,
  MAX_SEEK_STEP,
  MIN_PREVIEW_SCALE,
  MIN_SEEK_STEP,
  PREVIEW_SCALE_CODEC,
  SETTINGS_CAPABILITY,
  SETTINGS_FIELD,
  SEEK_STEP_CODEC,
  SPACE_MODE_CODEC,
  type CaptureCardScale,
  type VideoArrowMode,
  type VideoSpaceMode,
} from '../constants';

/** 设置项的值 */
export type VideoPreviewSettings = {
  /** ← / → 是快进 / 后退还是翻篇 */
  arrowMode: VideoArrowMode;
  /** 截图存放目录；空串表示默认（用户桌面） */
  captureDir: string;
  /** 截图落盘后是否把这一张收进程序坞（默认开） */
  captureToDock: boolean;
  /** 进坞前毛玻璃卡片占播放器内容区的比例档位（默认 45%） */
  captureCardScale: CaptureCardScale;
  /** 进度条悬停预览帧图的大小（占视频画面宽度的百分比，30–90） */
  previewScale: number;
  /** 快进 / 后退步长（秒） */
  seekStep: number;
  /** 空格键去向：播放 / 暂停、收进程序坞，或与 X 同一口径地关闭弹窗 */
  spaceMode: VideoSpaceMode;
  /** 网页全屏（框体铺满视口）是否保持开启：当作「怎么看」的偏好记住 */
  viewportFullscreen: boolean;
};

/** 设置 hook 的返回 */
export type UseVideoSettingsResult = {
  /** 当前设置 */
  settings: VideoPreviewSettings;
  /** 改方向键去向 */
  setArrowMode: (next: VideoArrowMode) => void;
  /** 改截图目录；传空串表示恢复默认（桌面） */
  setCaptureDir: (next: string) => void;
  /** 改「截图后加入程序坞」 */
  setCaptureToDock: (next: boolean) => void;
  /** 改进坞卡片的初始大小档位 */
  setCaptureCardScale: (next: CaptureCardScale) => void;
  /** 改预览帧大小（%）；越界值夹回合法区间 */
  setPreviewScale: (next: number) => void;
  /** 改步长；越界值夹回合法区间 */
  setSeekStep: (next: number) => void;
  /** 改空格键去向 */
  setSpaceMode: (next: VideoSpaceMode) => void;
  /** 改网页全屏（框体铺满视口）偏好 */
  setViewportFullscreen: (next: boolean) => void;
};

/** 设置改动的页内广播：同一份设置被页面窗与各坞窗各挂一份，靠它让其余实例重读 */
const SETTINGS_CHANGED_EVENT = 'video-preview-settings-changed';

/** 广播「这个命名空间的设置变了」 */
const broadcastSettingsChange = (storageKey: string) => {
  window.dispatchEvent(
    new CustomEvent(SETTINGS_CHANGED_EVENT, { detail: storageKey }),
  );
};

/** 从存储读出整组设置：挂载时一次，收到别人的广播时再一次 */
const readVideoSettings = (storageKey: string): VideoPreviewSettings => ({
  arrowMode: readStoredField(
    storageKey,
    SETTINGS_FIELD.arrowMode,
    ARROW_MODE_CODEC,
  ),
  captureCardScale: readStoredField(
    storageKey,
    SETTINGS_FIELD.captureCardScale,
    CAPTURE_CARD_SCALE_CODEC,
  ),
  captureDir: readStoredField(
    storageKey,
    SETTINGS_FIELD.captureDir,
    EXPORT_DIR_CODEC,
  ),
  captureToDock: readStoredField(
    storageKey,
    SETTINGS_FIELD.captureToDock,
    CAPTURE_TO_DOCK_CODEC,
  ),
  previewScale: readStoredField(
    storageKey,
    SETTINGS_FIELD.previewScale,
    PREVIEW_SCALE_CODEC,
  ),
  seekStep: readStoredField(
    storageKey,
    SETTINGS_FIELD.seekStep,
    SEEK_STEP_CODEC,
  ),
  spaceMode: readStoredField(
    storageKey,
    SETTINGS_FIELD.spaceMode,
    SPACE_MODE_CODEC,
  ),
  viewportFullscreen: readStoredField(
    storageKey,
    SETTINGS_FIELD.viewportFullscreen,
    FLAG_FIELD_CODEC,
  ),
});

/**
 * 读写视频预览的界面偏好。
 *
 * @param storageScope 页面标识（对应路由，拼法见 `@/utils/page-storage`）
 */
export const useVideoSettings = (
  storageScope: string,
): UseVideoSettingsResult => {
  const storageKey = scopedStorageKey(storageScope, SETTINGS_CAPABILITY);
  const [settings, setSettings] = useState<VideoPreviewSettings>(() =>
    readVideoSettings(storageKey),
  );

  /* 别的窗改完会广播：这扇窗重读一遍，几扇开着的窗才不会各拿一份旧值 */
  useEffect(() => {
    const handleChanged = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storageKey) {
        setSettings(readVideoSettings(storageKey));
      }
    };

    window.addEventListener(SETTINGS_CHANGED_EVENT, handleChanged);

    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, handleChanged);
  }, [storageKey]);

  const setArrowMode = useCallback(
    (next: VideoArrowMode) => {
      writeStoredField(
        storageKey,
        SETTINGS_FIELD.arrowMode,
        ARROW_MODE_CODEC,
        next,
      );
      setSettings((prev) => ({ ...prev, arrowMode: next }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  const setCaptureDir = useCallback(
    (next: string) => {
      writeStoredField(
        storageKey,
        SETTINGS_FIELD.captureDir,
        EXPORT_DIR_CODEC,
        next,
      );
      setSettings((prev) => ({ ...prev, captureDir: next }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  const setCaptureToDock = useCallback(
    (next: boolean) => {
      writeStoredField(
        storageKey,
        SETTINGS_FIELD.captureToDock,
        CAPTURE_TO_DOCK_CODEC,
        next,
      );
      setSettings((prev) => ({ ...prev, captureToDock: next }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  const setCaptureCardScale = useCallback(
    (next: CaptureCardScale) => {
      writeStoredField(
        storageKey,
        SETTINGS_FIELD.captureCardScale,
        CAPTURE_CARD_SCALE_CODEC,
        next,
      );
      setSettings((prev) => ({ ...prev, captureCardScale: next }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  const setPreviewScale = useCallback(
    (next: number) => {
      if (!Number.isFinite(next)) {
        return;
      }

      const value = Math.min(
        MAX_PREVIEW_SCALE,
        Math.max(MIN_PREVIEW_SCALE, Math.round(next)),
      );

      writeStoredField(
        storageKey,
        SETTINGS_FIELD.previewScale,
        PREVIEW_SCALE_CODEC,
        value,
      );
      setSettings((prev) => ({ ...prev, previewScale: value }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  const setSeekStep = useCallback(
    (next: number) => {
      if (!Number.isFinite(next)) {
        return;
      }

      const value = Math.min(
        MAX_SEEK_STEP,
        Math.max(MIN_SEEK_STEP, Math.round(next)),
      );

      writeStoredField(
        storageKey,
        SETTINGS_FIELD.seekStep,
        SEEK_STEP_CODEC,
        value,
      );
      setSettings((prev) => ({ ...prev, seekStep: value }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  const setSpaceMode = useCallback(
    (next: VideoSpaceMode) => {
      writeStoredField(
        storageKey,
        SETTINGS_FIELD.spaceMode,
        SPACE_MODE_CODEC,
        next,
      );
      setSettings((prev) => ({ ...prev, spaceMode: next }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  const setViewportFullscreen = useCallback(
    (next: boolean) => {
      writeStoredField(
        storageKey,
        SETTINGS_FIELD.viewportFullscreen,
        FLAG_FIELD_CODEC,
        next,
      );
      setSettings((prev) => ({ ...prev, viewportFullscreen: next }));
      broadcastSettingsChange(storageKey);
    },
    [storageKey],
  );

  return {
    setArrowMode,
    setCaptureCardScale,
    setCaptureDir,
    setCaptureToDock,
    setPreviewScale,
    setSeekStep,
    setSpaceMode,
    setViewportFullscreen,
    settings,
  };
};
