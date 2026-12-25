/**
 * 播放器控制栏右侧操作组的契约：选集、截图、外部打开、设置、网页全屏。
 * 编辑与删除排在 header（与整屏全屏同一行，删除已从控制栏移走），不在这组里。
 * 动作与弹层归属都在弹窗这一层，这里只把按钮按固定顺序排好，并把设置的值与改法转给设置面板。
 */

import type {
  VideoPreviewSettings,
  VideoSettingsSetters,
} from '../hooks/useVideoSettings';
import type { VideoPreviewItem } from '../types';

/** 控制栏右侧操作组入参 */
export type VideoFooterActionsProps = {
  /** 当前目录里的视频（选集列表，顺序即翻篇顺序） */
  items: readonly VideoPreviewItem[];
  /** 正在播放的条目 id */
  activeId: string;
  /** 点选某一条（选集） */
  onSelect: (id: string) => void;
  /** 截图正在落盘：相机按钮转圈 */
  capturing: boolean;
  /** 截当前一帧（与 `Enter` 同一口径）；不传则没有相机按钮（程序坞窗口里不能落盘） */
  onCapture?: () => void;
  /** 用外部播放器打开当前视频；不传则没有这颗按钮 */
  onOpenExternal?: () => void;
  /**
   * 隔空投送当前视频（本地文件才给）：给了 `airdropPath` 才画这颗按钮，
   * 路径由弹窗按当前条目给，这一组只管排位
   */
  airdropPath?: string;
  /** 外部播放器名称（跟设置里选的应用走），只用于按钮提示 */
  externalApp?: string;
  /** 弹层层级：程序坞窗口里把设置 / 选集弹层抬到窗口之上 */
  popoverZIndex?: number;
  /** 设置面板是否展开 */
  settingsOpen: boolean;
  /** 设置面板开合回调 */
  onSettingsChangeOpened: (opened: boolean) => void;
  /** 选集弹层是否展开（状态归弹窗：列表快捷键 `L` 要读它） */
  episodeOpen: boolean;
  /** 选集弹层开合回调：上层据此汇总「有没有弹层开着」，点画面只收弹层、不切播放 */
  onEpisodeChangeOpened: (opened: boolean) => void;
  /** 网页全屏（框体铺满视口）是否开启 */
  viewportFullscreen: boolean;
  /** 切网页全屏 */
  onToggleViewportFullscreen: () => void;
  /** 视频预览设置（弹窗持有并持久化）：整组转给设置面板，不在这里逐字段拆 */
  settings: VideoPreviewSettings;
  /** 各字段的改法 */
  settingsSetters: VideoSettingsSetters;
  /** 这扇窗是程序坞恢复出来的：设置里不出现方向键去向，速查里也不列 `[` / `]` */
  dockWindow: boolean;
  /** 调系统目录选择框选截图存放目录；返回 null 表示取消；不传则路径没有「选择目录」 */
  onPickDir?: () => Promise<string | null>;
  /** 本组按钮与弹层内所有 tip 固定深底浅字、不随主题反转 */
  tipDark?: boolean;
};
