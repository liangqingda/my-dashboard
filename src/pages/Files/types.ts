/**
 * 文件浏览页的类型定义。
 * 数据来自 Vite 中间件 `/api/files` 对本机目录的只读扫描（见 `docs/local-repo-data.md`）。
 * 列表只消费摘要；Markdown 预览会按单篇另行读取正文，视频 / 图片走各自的流式接口。
 */

/** 列表里的一条子文件夹 */
export type FolderEntry = {
  /** 文件夹名（不含路径） */
  name: string;
  /** 文件夹绝对路径，点开时原样回传给中间件 */
  path: string;
  /** 最后修改时间（毫秒时间戳）：子文件夹之间按它「新的在前」 */
  updatedMs: number;
  /** 直属条目数（文件夹 + 文件，不递归子目录） */
  itemCount: number;
  /** 背景弹窗可见条目数：直属图片 + 含图直属子目录；弹窗只列图片，按这一层会展示的条目计数 */
  imageEntryCount: number;
  /** 文件夹内出现过的文件分类（含深层，按中间件的扫描预算收口） */
  categories: FileCategory[];
  /** 直属子项里有没有应用包：只勾「App」时据此露出真正的应用目录 */
  hasApps: boolean;
};

/** 文件归类：与中间件 `FileCategory` 同一套档位，用于区分图标与类型筛选 */
export type FileCategory = 'video' | 'image' | 'pdf' | 'markdown' | 'app' | 'other';

/** 类型筛选的操作方式：多选（可勾多类）/ 单选（一次一类），在设置面板里切 */
export type TypeFilterMode = 'multi' | 'single';

/**
 * 一条快捷键：动作用一句话说清，键位按「先修饰键、后本体」排成一个个键帽。
 * 列表页与拖拽弹窗里认的键位都收在 `constants.ts` 的 `FILES_SHORTCUTS`（设置面板直接读那一份）。
 */
export type FilesShortcut = {
  /** 这一下做什么 */
  action: string;
  /** 键位：逐枚画成键帽，例如 `['⌘', '点击']` */
  keys: readonly string[];
};

/**
 * 拖拽移动的走法：`modal` ＝拖起就开全屏弹窗逐层挑目标（默认）；
 * `direct` ＝不开弹窗，直接把条目拖到列表里的某个文件夹上松手。
 */
export type MoveMode = 'modal' | 'direct';

/** 列表里的一条应用包（`.app`） */
export type AppEntry = {
  /** 显示名：文件名的 `.app` 后缀已去掉 */
  name: string;
  /** 应用包绝对路径，卸载时原样回传给中间件 */
  path: string;
  /** 包的最后修改时间（ISO 8601） */
  updatedAt: string;
  /** 最后修改时间（毫秒）：应用之间按它「新的在前」 */
  updatedMs: number;
  /** 是否系统自带：这类应用不给卸载入口 */
  system: boolean;
};

/** 列表里的一条文件 */
export type FileEntry = {
  /** 文件名（含扩展名） */
  name: string;
  /** 文件绝对路径 */
  path: string;
  /** 文件大小（字节） */
  size: number;
  /** 最后修改时间（ISO 8601） */
  updatedAt: string;
  /** 最后修改时间（毫秒）：同类别内按它「新的在前」 */
  updatedMs: number;
  /** 文件归类，用于区分图标与类型筛选 */
  category: FileCategory;
  /** 文本类文件，点一下交给 VSCode 打开；Markdown / PDF / 媒体等都不是 */
  editorOpenable: boolean;
  /** iCloud 云端占位：真实字节未落地，预览 / 缩略图会先触发下载 */
  cloudPlaceholder: boolean;
};

/** 能被拖拽移动的条目：文件夹与文件（应用包不参与移动） */
export type DraggableEntry = FolderEntry | FileEntry;

/** 能播放视频的本机应用（外部打开的目标） */
export type VideoAppOption = {
  /** 应用名，`open -a` 用它；设置里就当选中值 */
  name: string;
  /** 应用包绝对路径，仅用于展示与判重 */
  path: string;
};

/** 视频点击后的去向：弹窗预览 / 交给外部应用 */
export type VideoOpenMode = 'preview' | 'external';

/** 视频瓦片封面：视频帧 / 外部播放器图标 / 默认（视频分类图标） */
export type VideoThumbStyle = 'frame' | 'app-icon' | 'icon';

/** 图片瓦片封面：缩略图 / 默认（图片分类图标） */
export type ImageThumbStyle = 'thumb' | 'icon';

/** 一个卷的剩余可用空间 */
export type VolumeSpace = {
  /** 卷名：外接卷取挂载点最后一段；启动卷没有名字，为 null */
  name: string | null;
  /** 挂载点绝对路径（启动卷是 `/`） */
  mountPoint: string;
  /** 剩余可用字节 */
  freeBytes: number;
};

/** 目录所在的卷空间：启动卷恒有，目录在外接卷时再带那一卷 */
export type DirSpace = {
  /** 本机启动卷的剩余可用空间 */
  system: VolumeSpace;
  /** 当前目录所在的外接卷；目录不在外接卷上时为 null */
  external: VolumeSpace | null;
};

/** 本机内存的一组指标：总量与可用量恒有，压缩页 / 交换读不到时为 null */
export type MemorySpace = {
  /** 物理内存总量 */
  totalBytes: number;
  /** 可用（可重新分配）的内存 */
  freeBytes: number;
  /** 压缩页占用：仍在 RAM 里，只是被压小；读不到为 null */
  compressedBytes: number | null;
  /** 交换空间总量：落在 SSD 上的 swapfile；读不到为 null */
  swapTotalBytes: number | null;
  /** 交换空间已用；读不到为 null */
  swapUsedBytes: number | null;
};

/** 内存压力档：由可用内存占比推出，只用于标题栏那一个字 */
export type MemoryPressureLevel = 'low' | 'mid' | 'high';

/** 占用排行的档位：内存按进程 RSS 排，存储按主目录直属文件夹 / 文件大小排 */
export type UsageTopKind = 'memory' | 'storage';

/** 排行里的一条：进程名或目录 / 文件名 + 占用字节；存储条目带绝对路径 */
export type UsageTopItem = {
  /** 显示名：进程 comm 或条目基底名 */
  name: string;
  /** 占用字节 */
  bytes: number;
  /** 存储条目的绝对路径；内存条目为 null */
  path: string | null;
};

/** 一次目录扫描的结果 */
export type DirListing = {
  /** 当前目录绝对路径 */
  path: string;
  /** 当前目录名 */
  name: string;
  /** 父目录绝对路径；已是文件系统根时为 null */
  parent: string | null;
  /** 子文件夹（按名称排序） */
  folders: FolderEntry[];
  /** 直属应用包（按修改时间倒序，同刻按显示名） */
  apps: AppEntry[];
  /** 直属文件（先按类别、同类别内按修改时间倒序） */
  files: FileEntry[];
  /** 启动卷 / 外接卷的剩余空间；读不到时为 null，页面不显示这条指标 */
  space: DirSpace | null;
  /** 本机内存 / 压缩页 / 交换；读不到时为 null，页面不显示这一组指标 */
  memory: MemorySpace | null;
};

/** 目录取数 hook 的返回 */
export type UseFilesDirResult = {
  /** 当前目录扫描结果；还没选目录时为 null */
  listing: DirListing | null;
  /** 当前打开的目录绝对路径；空串表示还没选目录 */
  currentDir: string;
  /** 首次 / 切换目录加载中 */
  loading: boolean;
  /** 读取失败原因 */
  error: string | null;
  /** 打开指定目录（含路径校验由中间件收口） */
  openDir: (dir: string) => void;
  /** 调起系统目录选择器，选中后打开；取消则保持当前目录 */
  pickDir: () => void;
  /** 目录选择框正在等待用户选择：按钮据此显示进度 */
  picking: boolean;
  /** 手动刷新当前目录（显示 loading） */
  refresh: () => void;
  /** 静默刷新当前目录，供页面级刷新订阅 */
  reload: () => Promise<void>;
};

/** 收藏的一条目录：路径用于直达，名字用于列表展示 */
export type FavoriteEntry = {
  /** 目录绝对路径 */
  path: string;
  /** 目录名（列表展示用） */
  name: string;
  /** 是否固定在列表顶部；固定项不给移除按钮 */
  pinned: boolean;
};

/** 展示形式：网格瓦片 / 表格平铺 */
export type FilesViewMode = 'grid' | 'table';

/** 展示形式 hook 的返回 */
export type UseFilesViewModeResult = {
  /** 当前形态 */
  view: FilesViewMode;
  /** 是不是网格形态；页面据此决定渲染哪一份 */
  isGridView: boolean;
  /** 切到指定形态并写回存储 */
  setView: (view: FilesViewMode) => void;
};

/** 列表分组键：文件夹 / 应用 / 文件分类（应用包文件并入「其它」，不另成一段） */
export type EntryGroupKey = 'folder' | 'app' | Exclude<FileCategory, 'app'>;

/** 表格的一行：一个条目一行，文件夹在前、应用其次、文件在后（与网格同一顺序） */
export type FilesRow =
  | { kind: 'folder'; folder: FolderEntry }
  | { kind: 'app'; app: AppEntry }
  | { kind: 'file'; file: FileEntry };

/** 卸载前扫出来的一条残留 */
export type AppResidue = {
  /** 绝对路径 */
  path: string;
  /** 中文说明，直接进确认弹窗 */
  label: string;
};

/** 应用卸载前的中介报告：应用本体摘要 + 将一并删除的残留 */
export type AppResidueReport = {
  /** 应用本体摘要 */
  app: {
    /** 显示名 */
    name: string;
    /** 应用包绝对路径 */
    path: string;
    /** bundle id；读不到时为 null */
    bundleId: string | null;
    /** 是否系统自带（这类应用不给卸载入口） */
    system: boolean;
  };
  /** 应用本体之外、将一并删除的残留 */
  residues: AppResidue[];
};

/** 卸载结果 */
export type AppUninstallResult = {
  /** 已删除的绝对路径 */
  removed: string[];
  /** 删除失败的条目 */
  failed: { path: string; message: string }[];
};

/** 还占着外接盘的一个进程 */
export type VolumeHolder = {
  /** 进程号 */
  pid: number;
  /** 进程名 */
  name: string;
  /** 跑它的用户 */
  user: string;
  /** 能不能由本项目结束 */
  canKill: boolean;
  /** 不能结束的原因；能结束时为 null */
  reason: string | null;
};

/** 一次推出请求的结果：已卸载，或还占着需要用户决定 */
export type EjectVolumeResult =
  | {
      status: 'ejected';
      /** 卷挂载点 */
      mountPoint: string;
      /** 本次释放的本站读流条数 */
      released: number;
      /** 本次结束的进程号 */
      killed: number[];
    }
  | {
      status: 'busy';
      /** 卷挂载点 */
      mountPoint: string;
      /** 本次释放的本站读流条数 */
      released: number;
      /** 本次已结束的进程号（首次请求为空） */
      killed: number[];
      /** 仍占着盘的进程 */
      holders: VolumeHolder[];
      /** 占用清单是否枚举成功 */
      holdersKnown: boolean;
      /** 系统给的失败原因 */
      message: string;
    };

/** 一条瓦片的快照：拷下来的 HTML 本体 + 当时量到的尺寸（拖拽影像按它画） */
export type DragTileImage = { height: number; html: string; width: number };

/** 直接拖拽移动 hook 的入参：搬一条、搬完把搬走的条目回给页面（页面据此清待拖拽区） */
export type DirectMoveArgs = {
  /** 执行移动；成功返回 true（失败原因由它自己弹通知） */
  moveEntry: (source: string, targetDir: string) => Promise<boolean>;
  /** 这批搬完了：把真搬走的条目与落点回给页面 */
  onMoved: (entries: DraggableEntry[], targetDir: string) => void;
};
