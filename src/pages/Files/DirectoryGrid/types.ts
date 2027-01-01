/**
 * 目录网格的 props。
 */

import type { DragEvent } from 'react';

import type { MoveProgress } from '../hooks/use-drag-move/types';
import type {
  AppEntry,
  DraggableEntry,
  EntryGroupKey,
  FileEntry,
  FilesRow,
  FolderEntry,
  ImageThumbStyle,
  VideoThumbStyle,
} from '../types';

/** 网格的入参 */
export type DirectoryGridProps = {
  /**
   * 显示顺序：网格与表格共用同一条序列，所有条目按修改时间新的在前，
   * 类型只决定用哪种瓦片 / 归哪一段。
   */
  rows: FilesRow[];
  /** 直属文件：只用于取视频时长，顺序以 `rows` 为准 */
  files: FileEntry[];
  /** 预览已经在置物架里的媒体路径：瓦片据此换成「从置物架移除」 */
  shelvedMediaPaths: ReadonlySet<string>;
  /** 列表是否按类型分组成段展示 */
  grouped: boolean;
  /** 已收起的分组键集合；空集表示全部展开 */
  collapsedGroups: ReadonlySet<EntryGroupKey>;
  /** 切换某一组的展开 / 收起 */
  onToggleGroup: (key: EntryGroupKey) => void;
  /** 列表正在取数：只有取数期间才给对应文件夹瓦片挂进度 */
  loading: boolean;
  /** 正在打开的文件夹路径；null 表示没有打开请求在跑 */
  loadingFolder: string | null;
  /** 正在被拖走的条目路径（直接拖模式下可能是一批，全都要弱化） */
  dragPaths: string[];
  /** 当前悬停的放置目标文件夹路径；null 表示没有目标 */
  dropTarget: string | null;
  /** 目录里一条都没有时的说明文案；null 表示有内容（文案要占住空白落点，别让它变成死区） */
  emptyText: string | null;
  /** 空态是否由筛选造成：是则空态图标取「筛选无命中」档 */
  emptyFiltered?: boolean;
  /** 直接拖模式下的禁用落点（该文件夹在待拖拽区里）；null 表示没有 */
  dropBlockedPath: string | null;
  /**
   * 直接拖模式下正在搬家：落在哪个目录、搬到第几条。命中某一格时那一格接着画进度，
   * 不再走中间那层进度弹窗。
   */
  folderProgress: MoveProgress | null;
  /**
   * 待拖拽区里已有的路径：这些瓦片画选中框，再点一下是移除。
   * 应用包不参与（不进待拖拽区、也不能拖）。
   */
  pendingPaths: string[];
  /** 待拖拽区非空：此时点条目是「加入 / 移除」，不再打开 */
  pendingActive: boolean;
  /**
   * 把某条目加入 / 移出待拖拽区（点击语义，含 ⌘ / Shift + 点击）；
   * `from` 是点选那一刻瓦片的屏幕矩形，加入时用来播「飞进待拖拽区」的动画。
   * 瓦片右上角那颗「加入 / 移出待拖拽区」也走这条，量不到整张瓦片时 `from` 缺省、不播动画。
   */
  onTogglePending: (entry: FolderEntry | FileEntry, from?: DOMRect) => void;
  /**
   * `Shift` + 点击的连选：把锚点到这一条之间整段收进待拖拽区。
   * `ordered` 是列表当前的显示顺序（按修改时间倒序、应用包不参与），锚点由 `useDragPending` 记着。
   */
  onSelectRange: (ordered: DraggableEntry[], path: string) => void;
  /** 连选用的显示顺序（由列表层按当前可见条目拼好，两个视图共用同一份） */
  selectOrder: DraggableEntry[];
  /** 拖拽进行中：文件名一律不弹 hover 提示 */
  tipsOff: boolean;
  /** 应用目录（`/Applications` 这类）用定宽列，文件夹与应用同尺寸、不随屏幕拉伸 */
  fixedColumns: boolean;
  /** 网格瓦片宽度（px）：设置面板里调，是列宽基准，实际列宽由列数均分铺满 */
  tileWidth: number;
  /** hover 玻璃层透明度（0–100） */
  /** 设置里的播放器应用名：视频封面摆播放器图标时用它 */
  videoApp: string;
  /** 视频瓦片封面摆什么：视频帧 / 播放器图标 / 默认视频图标 */
  videoThumbStyle: VideoThumbStyle;
  /** 图片瓦片封面摆什么：缩略图 / 默认图片图标 */
  imageThumbStyle: ImageThumbStyle;
  /** 打开某个子文件夹 */
  onOpenFolder: (dir: string) => void;
  /** 打开某条视频（交给视频预览弹窗） */
  onOpenVideo: (file: FileEntry) => void;
  /** 用外部播放器打开某个视频（瓦片上那枚播放器小图标） */
  onOpenExternalVideo: (path: string) => void;
  /** 打开某张图片（交给图片预览弹窗） */
  onOpenImage: (file: FileEntry) => void;
  /** 打开某篇 Markdown（交给内置预览弹窗） */
  onOpenMarkdown: (file: FileEntry) => void;
  /** 用 VSCode 打开某个条目：文本类文件（`editorOpenable`）与文件夹；文件夹整层挂成工作目录 */
  onOpenInEditor: (entry: FolderEntry | FileEntry) => void;
  /** 在访达中打开某个文件夹（文件夹瓦片 hover 时那颗按钮） */
  onOpenInFinder: (folder: FolderEntry) => void;
  /** 开始拖拽一条目：路径用于移动，名字用于移动弹窗标题 */
  onDragStartEntry: (entry: FolderEntry | FileEntry) => void;
  /** 拖拽结束 */
  onDragEnd: () => void;
  /** 拖拽经过某文件夹（网格与表格共用同一套移动口径） */
  onDragOverFolder: (path: string, event: DragEvent<HTMLElement>) => void;
  /** 拖拽离开某文件夹 */
  onDragLeaveFolder: (path: string) => void;
  /**
   * 松手落在网格空白处：直接拖模式下等于「搬进当前这一层」；
   * 不给就还是老语义（落空即取消）。
   */
  onDropBlank?: () => void;
  /** 松手放入某文件夹 */
  onDropFolder: (path: string) => void;
  /** 重命名某个条目（弹窗改名） */
  onEditEntry: (entry: FolderEntry | FileEntry) => void;
  /** 点应用瓦片：交给系统打开这个应用 */
  onOpenApp: (app: AppEntry) => void;
  /** 正在启动的应用路径；null 表示没有启动请求在跑 */
  launchingApp: string | null;
  /** 请求卸载某个应用（先弹二次确认并列出残留） */
  onRequestUninstallApp: (app: AppEntry) => void;
  /** 请求删除某个条目（先弹二次确认） */
  onRequestDeleteEntry: (path: string) => void;
  /** 请求把某张图片设为桌面墙纸（先弹二次确认；只有图片瓦片有这颗按钮） */
  onSetWallpaper: (file: FileEntry) => void;
  /** 请求把某张图片设为网站背景（先弹二次确认；只有图片瓦片有这颗按钮） */
  onSetSiteBackground: (file: FileEntry) => void;
  /** 把某条媒体直接收进置物架（图片 / 视频瓦片 hover 时多一颗按钮） */
  onMinimizeFileToShelf: (file: FileEntry, sourceEl: HTMLElement | null) => void;
  /** 把某条媒体从置物架移除（同一条已在架里时，那颗按钮换这个去向） */
  onRemoveFileFromShelf: (file: FileEntry) => void;
};
