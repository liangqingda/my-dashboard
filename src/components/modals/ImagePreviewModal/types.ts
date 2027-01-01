/**
 * 图片预览弹窗的契约：与视频预览同形——当前目录的图片列表 + 当前一张的整图，另加裁剪。
 *
 * 弹窗只负责「裁哪一块、怎么编码」；把结果写到哪（替换源文件 / 另存到所选目录）由调用方实现，
 * 本组件不知道文件系统长什么样。
 */

import type { PreviewItem } from '@/components/panels/PreviewItemList/types';

/** 一条可预览的图片 */
export type ImagePreviewItem = PreviewItem & {
  /** 图片地址（中间件整份返回字节） */
  src: string;
  /** iCloud 云端占位：取图前要先下载到本机，舞台按下载中提示 */
  cloudPlaceholder?: boolean;
  /**
   * 加载中的说明文案（不给就是默认的「正在读图」转圈）：取一张图要等下载 / 转码时，
   * 用一句话说清在等什么、大概多久，不让用户对着空转圈猜
   */
  loadingHint?: string;
};

/** 裁剪的保存方式：覆盖源文件 / 另存到所选目录下的「- 裁剪」目录 */
export type ImageCropMode = 'replace' | 'copy';

/**
 * header 的就近弹层：同一时刻只开一块（图片列表 / 裁剪设置）。
 * 状态由弹窗持有——列表快捷键（`L`）与「弹层开着时 header 恒可见」都在那一层。
 */
export type ImagePreviewPanel = 'list' | 'settings';

/** 保存一张裁剪结果：路径、编码后的图、保存方式与另存父目录 */
export type ImageCropRequest = {
  /** 源文件绝对路径（`items` 里的 id） */
  path: string;
  /** 裁剪结果的 data URL（PNG / JPEG / WebP，与源扩展名一致） */
  dataUrl: string;
  /** 保存方式 */
  mode: ImageCropMode;
  /** `copy` 模式的另存父目录；空串回落源文件同级 */
  dir?: string;
};

/** 裁剪落盘后的回执：调用方按它拼提示，弹窗不碰存储细节 */
export type ImageCropResult = {
  /** 落盘后的绝对路径 */
  path: string;
  /** 文件名（含扩展名） */
  name: string;
  /** 所在目录；另存时是新建的「- 裁剪」目录 */
  dir: string;
  /** 实际使用的保存方式 */
  mode: ImageCropMode;
};

/** 图片预览弹窗的入参 */
export type ImagePreviewModalProps = {
  /** 是否打开 */
  opened: boolean;
  /** 当前目录的图片（顺序即翻篇顺序） */
  items: readonly ImagePreviewItem[];
  /** 当前条目 id；不在 `items` 里时组件不渲染内容 */
  activeId: string | null;
  /** 上层浮层（删除确认）开着：整组快捷键与焦点陷阱交给那一层，header 也恒可见 */
  blocked?: boolean;
  /** 关闭（内部会先退出整屏） */
  onClose: () => void;
  /** 切到某一张（翻篇与列表点选共用） */
  onSelect: (id: string) => void;
  /**
   * 保存裁剪结果；不传则 header 没有裁剪与裁剪设置入口。
   * 真正写盘归调用方，抛错由弹窗提示「保存失败」。
   */
  onCrop?: (request: ImageCropRequest) => Promise<ImageCropResult>;
  /**
   * 调系统目录选择框选另存父目录；返回 null 表示用户取消。
   * 不传则设置面板里的目录没有「选择目录」。
   */
  onPickCropDir?: () => Promise<string | null>;
  /** 请求删除当前图片：只应打开二次确认层；不传则没有删除按钮与删除键 */
  onRequestDelete?: ((id: string) => void) | null;
  /**
   * 请求编辑（重命名）当前图片：只应打开页面的重命名弹窗，不在这里改文件名；
   * 与删除同一组、排在删除左边，不传则没有这颗按钮。
   */
  onRequestEdit?: ((id: string, name: string) => void) | null;
  /** 请求把当前图片设为桌面墙纸：只应打开二次确认层；不传则 header 没有这颗按钮 */
  onRequestWallpaper?: ((id: string, name: string) => void) | null;
  /** 请求把当前图片设为网站背景：紧挨桌面墙纸右边，只应打开二次确认层；不传则没有这颗按钮 */
  onRequestSiteBackground?: ((id: string, name: string) => void) | null;
  /**
   * 这张图是本地文件，可以隔空投送：传了才出现那颗按钮（投送当前这张的绝对路径）。
   * 非本地来源的图片不传，按钮不出现；非 macOS / 纯静态托管由按钮自己收掉。
   */
  airdrop?: boolean;
  /** 页面标识（对应路由）：裁剪保存方式存在 `<标识>:image-preview` 里，组件不写死是哪一页 */
  storageScope: string;
  /**
   * 切换序号：由持有 `activeId` 的那一层报（翻篇 / 列表点选 / 删除后顺位切换都会加一），
   * 弹窗只把它转给左上角的计数浮标；打开与关窗时归零。
   */
  switchTick: number;
  /**
   * 这一窗是谁：页面打开的（默认）收起时要关掉页面状态；
   * 置物架自己恢复出来的窗口传 `shelf`，再收起只是回到图标。
   */
  shelfOrigin?: 'page' | 'shelf';
  /**
   * 置物架窗口根节点 id：恢复窗传收架条目 id，窗内翻篇不换根节点，
   * 收起动画才能继续找得到框体（「是否已收录」另按当前这张图算）；页面弹窗不传。
   */
  shelfId?: string;
};
