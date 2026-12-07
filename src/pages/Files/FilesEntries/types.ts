/**
 * 列表区的 props：数据由页面筛好，事件全部是页面 / hook 里已有的回调，这里只负责排布。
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

/** 列表区入参：网格与表格共用同一套数据与事件 */
export type FilesEntriesProps = {
  /** 筛完的应用包 */
  apps: AppEntry[];
  /** 预览已经在程序坞里的媒体路径：网格瓦片据此换成「从程序坞移除」 */
  dockedMediaPaths: ReadonlySet<string>;
  /** 当前拖拽源条目路径；null 表示没在拖拽 */
  /** 正在被拖走的条目路径（直接拖模式下可能是一批） */
  dragPaths: string[];
  /** 这个目录一条都没有时的说明文案；null 表示有内容 */
  emptyText: string | null;
  /** 空态是否由筛选造成：是则空态图标取「筛选无命中」档 */
  emptyFiltered?: boolean;
  /** 直接拖模式下正在搬家：落在哪个文件夹、搬到第几条（画在目标文件夹上，不进进度弹窗） */
  folderProgress: MoveProgress | null;
  /** 当前悬停的放置目标文件夹路径；null 表示没有目标 */
  dropTarget: string | null;
  /**
   * 直接拖模式下的禁用落点：这一格文件夹在待拖拽区里，不能把东西拖进去；
   * null 表示没有禁用中的格子（弹窗模式永远是 null）
   */
  dropBlockedPath: string | null;
  /** 筛完的文件 */
  files: FileEntry[];
  /** 筛完的子文件夹 */
  folders: FolderEntry[];
  /** 网格 / 表格 */
  isGridView: boolean;
  /** 列表是否按类型分组成段展示 */
  grouped: boolean;
  /** 已收起的分组键集合；空集表示全部展开 */
  collapsedGroups: ReadonlySet<EntryGroupKey>;
  /** 切换某一组的展开 / 收起 */
  onToggleGroup: (key: EntryGroupKey) => void;
  /** 正在切目录取数：整块列表蒙一层 loading */
  loading: boolean;
  /** 正在打开的文件夹路径：该瓦片 / 行显示进度 */
  loadingFolder: string | null;
  /** 表格视图的行（文件夹 → 应用 → 文件） */
  rows: FilesRow[];
  /** 待拖拽区里已攒的条目路径：网格据此画选中框 */
  pendingPaths: string[];
  /** 待拖拽区非空：网格里点条目变成加入 / 移除 */
  pendingActive: boolean;
  /** 把某条目加入 / 移出待拖拽区；`from` 是瓦片矩形，加入时用来播飞入动画（瓦片按钮给不出就缺省） */
  onTogglePending: (entry: FolderEntry | FileEntry, from?: DOMRect) => void;
  /** `Shift` + 点击的连选（网格 / 表格各自按自己的显示顺序拼 `ordered`） */
  onSelectRange: (ordered: DraggableEntry[], path: string) => void;
  /** 拖拽进行中：文件名不弹 hover 提示（表格与网格同口径） */
  tipsOff: boolean;
  /** 应用目录用定宽列：文件夹与应用同尺寸、不随屏幕拉伸 */
  fixedColumns: boolean;
  /** 网格瓦片宽度（px）：设置面板里调，是列宽基准，实际列宽由列数均分铺满 */
  tileWidth: number;
  /** hover 玻璃层透明度（0–100） */
  /** 设置里的播放器应用名：网格在外部模式下用它的图标 */
  videoApp: string;
  /** 视频瓦片封面摆什么：视频帧 / 播放器图标 / 默认视频图标 */
  videoThumbStyle: VideoThumbStyle;
  /** 图片瓦片封面摆什么：缩略图 / 默认图片图标 */
  imageThumbStyle: ImageThumbStyle;
  /** 拖拽结束 */
  onDragEnd: () => void;
  /** 拖拽离开某文件夹 */
  onDragLeaveFolder: (path: string) => void;
  /** 拖拽经过某文件夹 */
  onDragOverFolder: (path: string, event: DragEvent<HTMLElement>) => void;
  /** 开始拖拽一条目：路径用于移动，名字用于移动弹窗标题 */
  onDragStartEntry: (entry: FolderEntry | FileEntry) => void;
  /** 松手放入某文件夹 */
  /** 松手落在列表空白处（直接拖模式＝搬进当前这一层）；undefined 表示这一模式不接 */
  onDropBlank?: () => void;
  onDropFolder: (path: string) => void;
  /** 重命名某个条目 */
  onEditEntry: (entry: FolderEntry | FileEntry) => void;
  /** 正在启动的应用路径 */
  launchingApp: string | null;
  /** 点应用瓦片打开该应用 */
  onOpenApp: (app: AppEntry) => void;
  /** 打开某个子文件夹 */
  onOpenFolder: (dir: string) => void;
  /** 打开某条视频 */
  onOpenVideo: (file: FileEntry) => void;
  /** 用外部播放器打开某个视频（瓦片上那枚播放器小图标） */
  onOpenExternalVideo: (path: string) => void;
  /** 打开某张图片 */
  onOpenImage: (file: FileEntry) => void;
  /** 打开某篇 Markdown（交给内置预览弹窗） */
  onOpenMarkdown: (file: FileEntry) => void;
  /** 用 VSCode 打开某个条目：文本类文件与文件夹（文件夹整层挂成工作目录） */
  onOpenInEditor: (entry: FolderEntry | FileEntry) => void;
  /** 在访达中打开某个文件夹（网格文件夹瓦片的 hover 按钮与表格行共用） */
  onOpenInFinder: (folder: FolderEntry) => void;
  /** 请求删除某个条目 */
  onRequestDeleteEntry: (path: string) => void;
  /** 请求把某张图片设为桌面墙纸（先弹二次确认；列表与表格共用同一颗按钮） */
  onSetWallpaper: (file: FileEntry) => void;
  /** 请求把某张图片设为网站背景（先弹二次确认；列表与表格共用同一颗按钮） */
  onSetSiteBackground: (file: FileEntry) => void;
  /** 把某条媒体直接收进程序坞（网格瓦片 hover 时的按钮） */
  onMinimizeFileToDock: (file: FileEntry, sourceEl: HTMLElement | null) => void;
  /** 把某条媒体从程序坞移除（同一条已在坞里时，那颗按钮换这个去向） */
  onRemoveFileFromDock: (file: FileEntry) => void;
  /** 请求卸载某个应用 */
  onRequestUninstallApp: (app: AppEntry) => void;
};
