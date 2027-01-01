/**
 * 视频预览的入参：
 * - 条目与切换归调用方（它知道文件在哪）；
 * - 截图落盘也归调用方，组件只给「一帧 + 目标目录」；
 * - 界面偏好存在 localStorage，命名空间由调用方给（`storageScope`）。
 */

import type { PreviewItem } from '@/components/panels/PreviewItemList/types';

/** 弹窗里可切换的一条视频 */
export type VideoPreviewItem = PreviewItem & {
  /** 视频地址（浏览器可直接播放的 URL） */
  src: string;
  /**
   * 封面：网格用的那张缩略图，挂成 `<video poster>`。
   * 打开时先把这张图摆出来，而不是黑底转圈；同一地址网格已经取过，走缓存几乎不额外发请求。
   */
  poster: string;
};

/** 截图落盘成功后的回执：文案由调用方拼（它才知道存到了哪里） */
export type VideoPreviewCaptureReceipt = {
  /** 成功提示的正文 */
  message: string;
  /** 落盘文件名：置物架条目标题用它 */
  name?: string;
  /**
   * 落盘绝对路径：设置里允许「截图后加入置物架」时，这一条按路径收进架
   * （架条目只存路径，名称与取图地址由路径推导）。落盘接口没给路径时不收。
   */
  path?: string;
};

/** 就绪的那一支是谁：`own` 是自己那条（锚点），`other` 是翻到的别的视频 */
export type VideoReadySource = 'own' | 'other';

/** 视频预览弹窗的入参 */
export type VideoPreviewModalProps = {
  /** 是否打开 */
  opened: boolean;
  /** 当前目录里的视频列表：header 计数与翻篇、侧栏都按这份算 */
  items: readonly VideoPreviewItem[];
  /** 当前条目的 id；不在列表里时不渲染内容 */
  activeId: string | null;
  /** 页面标识（对应路由）：拼设置项的存储键，组件自己不写死是哪一页 */
  storageScope: string;
  /**
   * 切换序号：由持有 `activeId` 的那一层报（翻篇 / 选集点选 / 删除后顺位切换都会加一），
   * 弹窗只把它转给左上角的计数浮标；打开与关窗时归零。
   */
  switchTick: number;
  /** 切换条目（侧栏点选、翻篇都走它） */
  onSelect: (id: string) => void;
  /** 关闭 */
  onClose: () => void;
  /** 截图当前视频帧：入参是 PNG data URL 与目标目录（空串表示默认桌面） */
  onCapture?: (
    dataUrl: string,
    captureDir: string,
  ) => Promise<VideoPreviewCaptureReceipt>;
  /**
   * 选截图存放目录（系统目录选择框由调用方实现）；返回 null 表示用户取消。
   * 不传则设置面板里的路径没有「选择目录」。
   */
  onPickDir?: () => Promise<string | null>;
  /**
   * 用外部播放器打开当前视频（页面实现：IINA 优先，回落系统默认）。
   * 不传则 header 没有那颗按钮——组件不认识「IINA」或「文件在哪」，只把条目 id 交回去。
   */
  onOpenExternal?: (id: string) => void;
  /** 设置里选定的外部播放器名称（IINA / TV 等），只用于按钮提示 */
  externalApp?: string;
  /**
   * 这条视频是本地文件，可以隔空投送：传了控制栏才出现那颗按钮（投送当前这条的绝对路径）。
   * 非本地来源的视频不传；非 macOS / 纯静态托管由按钮自己收掉。
   */
  airdrop?: boolean;
  /**
   * 编辑（重命名）当前视频的请求：只应打开页面的重命名弹窗，不在这里改文件名；
   * 与删除同一组放进 header、排在整屏全屏左边，不传则没有这颗按钮。
   */
  onRequestEdit?: ((id: string, name: string) => void) | null;
  /**
   * 删除当前视频的请求：只应打开二次确认层，不在这里直接删；
   * 与编辑同一组放进 header，不传则 header 没有删除按钮，`Delete` 键也不触发。
   */
  onRequestDelete?: ((id: string) => void) | null;
  /**
   * 上层浮层（删除二次确认）开着：整组快捷键与焦点陷阱交给那一层，
   * 底下的播放器不再响应空格 / 方向键 / Delete。
   */
  blocked?: boolean;
  /**
   * 这一窗是谁：页面打开的（默认）收起时要关掉页面状态；
   * 置物架自己恢复出来的窗口传 `shelf`，再收起只是回到图标。
   */
  shelfOrigin?: 'page' | 'shelf';
  /**
   * 置物架窗口根节点 id：恢复窗传收架条目 id，窗内换段不换根节点，
   * 收起动画才能继续找得到框体（「是否已收录」另按当前这一段算）；页面弹窗不传。
   */
  shelfId?: string;
  /**
   * 关窗后是否保留播放器实例（置物架「收架不卸载」用）：
   * 收起期间 `<video>` 留在 DOM 里并暂停，再点图标接着播，不再重新读盘；
   * 页面弹窗不传——关掉就该卸载。
   */
  keepMounted?: boolean;
  /**
   * 这一片的媒体就绪了（元数据到位、能直接播）：容器拿它决定置物架图标上那颗冷热标记
   * 什么时候亮——「实例还留着」不够，得真能播才算热。幂等，重复打开同一片会多次回调。
   * 参数说清是哪一支：自己那条（锚点）在后台解好也算热，翻到的别片不算。
   */
  onMediaReady?: (source: VideoReadySource) => void;
};
