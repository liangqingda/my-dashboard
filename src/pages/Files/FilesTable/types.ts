/**
 * 表格平铺视图的 props。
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
} from '../types';

/** 表格的入参：数据与事件都与网格一致，只是换一种排布 */
export type FilesTableProps = {
  /** 筛选后的行：文件夹在前、应用其次、文件在后（见 `toFilesRows`） */
  rows: FilesRow[];
  /** 列表是否按类型分组成段展示 */
  grouped: boolean;
  /** 已收起的分组键集合；空集表示全部展开 */
  collapsedGroups: ReadonlySet<EntryGroupKey>;
  /** 切换某一组的展开 / 收起 */
  onToggleGroup: (key: EntryGroupKey) => void;
  /** 正在被拖走的条目路径（直接拖模式下可能是一批） */
  dragPaths: string[];
  /** 当前悬停的放置目标文件夹路径；null 表示没有目标 */
  dropTarget: string | null;
  /**
   * 这一次拖拽不能落在的文件夹（它自己在待拖拽区里）：那一行改画「不能放」并压暗，
   * 与网格瓦片同一套禁用口径。
   */
  dropBlockedPath: string | null;
  /** 这个目录一条都没有时的说明文案；null 表示有内容（空态要占住空白落点，别让它变成死区） */
  emptyText: string | null;
  /** 空态是否由筛选造成：是则空态图标取「筛选无命中」档，否则取「空目录」档 */
  emptyFiltered?: boolean;
  /**
   * 直接拖模式下正在搬家：落在哪个目录、搬到第几条。命中某一行时那一行接着画进度，
   * 不再走中间那层进度弹窗。
   */
  folderProgress: MoveProgress | null;
  /** 列表正在取数：只有取数期间才给对应文件夹行挂进度 */
  listLoading: boolean;
  /** 正在打开的文件夹路径：该行名称后显示进度且整行暂不可点 */
  loadingFolder: string | null;
  /** 正在启动的应用路径 */
  launchingApp: string | null;
  /** 点应用名称交给系统打开该应用 */
  onOpenApp: (app: AppEntry) => void;
  /** 打开某个子文件夹（点名称进入下一层） */
  onOpenFolder: (dir: string) => void;
  /** 打开某条视频（点名称交给视频预览弹窗） */
  onOpenVideo: (file: FileEntry) => void;
  /** 打开某张图片（点名称交给图片预览弹窗） */
  onOpenImage: (file: FileEntry) => void;
  /** 打开某篇 Markdown（点名称交给内置预览弹窗） */
  onOpenMarkdown: (file: FileEntry) => void;
  /** 用 VSCode 打开某个条目：文本类文件点名称交给 VSCode，文件夹由操作列那颗按钮交给它 */
  onOpenInEditor: (entry: FolderEntry | FileEntry) => void;
  /** 在访达中打开某个文件夹（操作列那颗按钮） */
  onOpenInFinder: (folder: FolderEntry) => void;
  /**
   * 用外部播放器打开某条视频：名称右侧那枚播放器图标，与网格瓦片体积旁那枚同一个入口、
   * 同一个回调，只是站位不同。
   */
  onOpenExternalVideo: (path: string) => void;
  /** 外部播放器名：那枚图标的图标与提示文案都取自它 */
  videoApp: string;
  /** 开始拖拽一条目：路径用于移动，名字用于移动弹窗标题 */
  onDragStartEntry: (entry: FolderEntry | FileEntry) => void;
  /** 拖拽结束 */
  onDragEnd: () => void;
  /** 拖拽经过某文件夹 */
  onDragOverFolder: (path: string, event: DragEvent<HTMLElement>) => void;
  /** 拖拽离开某文件夹 */
  onDragLeaveFolder: (path: string) => void;
  /**
   * 松手落在表格的空白处：直接拖模式下等于「搬进当前这一层」；
   * 不给就还是老语义（落空即取消）。
   */
  onDropBlank?: () => void;
  /** 松手放入某文件夹 */
  onDropFolder: (path: string) => void;
  /** 重命名某个条目（弹窗改名） */
  onEditEntry: (entry: FolderEntry | FileEntry) => void;
  /** 请求卸载某个应用（先弹二次确认并列出残留） */
  onRequestUninstallApp: (app: AppEntry) => void;
  /** 请求删除某个条目（先弹二次确认） */
  onRequestDeleteEntry: (path: string) => void;
  /** 请求把某张图片设为桌面墙纸（先弹二次确认；只有图片行有这颗按钮） */
  onSetWallpaper: (file: FileEntry) => void;
  /** 请求把某张图片设为网站背景（先弹二次确认；只有图片行有这颗按钮） */
  onSetSiteBackground: (file: FileEntry) => void;
  /** 预览已经在程序坞里的媒体路径：媒体行那颗按钮据此换成「从程序坞移除」 */
  dockedMediaPaths: ReadonlySet<string>;
  /** 把某条媒体直接收进程序坞（图片 / 视频行才有这颗按钮） */
  onMinimizeFileToDock: (file: FileEntry, sourceEl: HTMLElement | null) => void;
  /** 把某条媒体从程序坞移除（这条已在坞里时，那颗按钮换这个去向） */
  onRemoveFileFromDock: (file: FileEntry) => void;
  /** 拖拽进行中：名称一律不弹 hover 提示（提示会挡在拖拽物上） */
  tipsOff: boolean;
  /** 待拖拽区非空：点条目变成加入 / 移除，不再打开 */
  pendingActive: boolean;
  /** 已在待拖拽区里的路径：行上给选中态 */
  pendingPaths: string[];
  /** 点条目加入 / 移出待拖拽区（起点矩形给飞入动画用） */
  onTogglePending: (entry: FileEntry | FolderEntry, from: DOMRect) => void;
  /** `Shift` + 点击的连选：`ordered` 是列表当前顺序，锚点由 `useDragPending` 记着 */
  onSelectRange: (ordered: DraggableEntry[], path: string) => void;
  /** 连选用的显示顺序（由列表层拼好），直接回传给 `onSelectRange` */
  selectOrder: DraggableEntry[];
};
