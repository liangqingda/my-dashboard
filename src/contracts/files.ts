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

/**
 * 隔空投送的记录仓库来源：笔记页只知道「哪个仓库里的哪一篇」，
 * 由中间件按各仓库根目录解析成绝对路径（口径见 `src/pages/Files/README.md`）。
 */
export type AirdropSource =
  | 'english-notes'
  | 'english-grammar'
  | 'tech'
  | 'gov-job';

/**
 * 一条隔空投送目标：文件页给绝对路径；笔记页给仓库键 + 仓库内的相对路径。
 * 两种形状二选一，中间件按有没有 `path` 分辨。
 */
export type AirdropTarget =
  | { path: string }
  | { source: AirdropSource; name: string };

/** 文件归类：与中间件 `FileCategory` 同一套档位，用于区分图标与类型筛选 */
export type FileCategory = 'video' | 'image' | 'pdf' | 'markdown' | 'app' | 'other';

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

/** 一次目录扫描的结果 */
export type DirListing = {
  /** 当前目录绝对路径 */
  path: string;
  /** 当前目录名 */
  name: string;
  /** 父目录绝对路径；已是文件系统根时为 null */
  parent: string | null;
  /** 子文件夹（按修改时间倒序） */
  folders: FolderEntry[];
  /** 直属应用包（按修改时间倒序，同刻按显示名） */
  apps: AppEntry[];
  /** 直属文件（按修改时间倒序，同刻按名称升序；不再按类别分段） */
  files: FileEntry[];
  /** 启动卷 / 外接卷的剩余空间；读不到时为 null，页面不显示这条指标 */
  space: DirSpace | null;
  /** 本机内存 / 压缩页 / 交换；读不到时为 null，页面不显示这一组指标 */
  memory: MemorySpace | null;
};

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
  /** 已挂载的外接卷，与当前目录无关 */
  externalVolumes: VolumeSpace[];
  /** 本机启动卷的剩余可用空间 */
  system: VolumeSpace;
  /** 当前目录所在的外接卷；目录不在外接卷上时为 null */
  external: VolumeSpace | null;
};
