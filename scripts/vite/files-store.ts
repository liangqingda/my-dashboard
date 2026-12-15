/**
 * 本机任意目录的扫描与写盘：列出指定目录下的子文件夹与常规文件，不限文件类型；
 * 另提供新建 / 重命名 / 移动 / 删除的写盘收口。
 *
 * 这一层不假设固定仓库位置——目录路径由页面在查询参数里给出，
 * 校验与错误归类都收在这里，路由壳只负责拼响应。
 */

import { execFile } from 'node:child_process';
import { lstat, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { getSystemErrorName, promisify } from 'node:util';

import type { Dirent } from 'node:fs';

import { describeAppEntry, isAppBundleName } from './files-apps.ts';
import { isCloudPlaceholder } from './files-cloud.ts';
import { pickNativeDirectory } from './files-picker.ts';
import { errorCode } from './http-error.ts';
import type { AppEntry } from './files-apps.ts';

const execFileAsync = promisify(execFile);

/** 文件归类：前端按这一档换图标、做类型筛选；认不出扩展名的落 `other` */
export type FileCategory = 'video' | 'image' | 'pdf' | 'markdown' | 'app' | 'other';

/** 各分类识别的扩展名（小写、带点）；归类只看扩展名，不读文件内容 */
const CATEGORY_EXTENSIONS: Readonly<Record<Exclude<FileCategory, 'app' | 'other'>, readonly string[]>> = {
  video: [
    '.mp4',
    '.mov',
    '.mkv',
    '.avi',
    '.webm',
    '.m4v',
    /*
     * 不收裸 `.ts`：MPEG 传输流与 TypeScript 源码同扩展名，项目目录里满屏 `.ts`
     * 会被当成视频排到「视频」那一段。真要认，用 `.m2ts` 这类不会撞车的写法。
     */
    '.flv',
    '.wmv',
    '.mpeg',
    '.mpg',
    '.m2ts',
    '.3gp',
  ],
  image: [
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.webp',
    '.bmp',
    '.tif',
    '.tiff',
    '.heic',
    '.heif',
    '.avif',
    /* 「照片」图库里视频的封面帧存成 `.THM`（实为 JPEG），收进来才能当封面显示 */
    '.thm',
  ],
  pdf: ['.pdf'],
  markdown: ['.md', '.markdown'],
};

/** 分类的固定顺序，拼文件夹分类摘要时按它排，与前端筛选项一致 */
const CATEGORY_ORDER: readonly FileCategory[] = [
  'video',
  'image',
  'pdf',
  'markdown',
  'app',
  'other',
];

/**
 * 文件夹分类摘要的扫描预算：只用来判断「里面有没有这类文件」，
 * 逐层往下找，累计看够这么多个条目或走够这么多层就收工，不保证数尽整棵树。
 */
const FOLDER_CATEGORY_BUDGET = 2000;
const FOLDER_CATEGORY_DEPTH = 6;

/**
 * 列表排序：**先按类别、再按最后修改时间新的在前**，同类里同刻按名称兜底。
 *
 * 类别的先后沿用 `CATEGORY_ORDER`（与筛选面板里那排顺序一致），于是网格里
 * 「文件夹 → 应用 → 视频 → 图片 → PDF → Markdown → 其它」成段排开，同类才能连在一起。
 * 目录自己内部（子文件夹 / 应用包）没有类别之分，只按修改时间排。
 */
export const compareFilesByCategoryThenUpdated = (
  a: { category: FileCategory; updatedMs: number; name: string },
  b: { category: FileCategory; updatedMs: number; name: string },
): number =>
  CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
  b.updatedMs - a.updatedMs ||
  a.name.localeCompare(b.name);

/** 同一组条目内按最后修改时间新的在前，同刻按名称 */
export const compareByUpdatedDesc = (
  a: { updatedMs: number; name: string },
  b: { updatedMs: number; name: string },
): number => b.updatedMs - a.updatedMs || a.name.localeCompare(b.name);

/** 目录里的一条子文件夹 */
export type FolderEntry = {
  /** 文件夹名（不含路径） */
  name: string;
  /** 文件夹的绝对路径，点开时原样回传给中间件 */
  path: string;
  /** 该文件夹直属的条目数（文件夹 + 文件，不递归子目录） */
  itemCount: number;
  /**
   * 背景选择弹窗里可见的条目数：直属图片文件 + 内含图片的直属子目录。
   * 弹窗只列图片，深层才有的图片按所属子目录露出，点开该目录才看得到；只统计这一层会被展示的条目。
   */
  imageEntryCount: number;
  /** 文件夹内出现过的文件分类（含深层，按扫描预算收口）；按类型筛选时用它决定要不要露出这个文件夹 */
  categories: FileCategory[];
  /** 直属子项里有没有应用包（`.app`，含符号链接）：只勾「App」时据此露出真正的应用目录 */
  hasApps: boolean;
  /** 最后修改时间（毫秒）：子文件夹之间按它「新的在前」 */
  updatedMs: number;
};

/** 目录里的一条文件 */
export type FileEntry = {
  /** 文件名（含扩展名） */
  name: string;
  /** 文件的绝对路径 */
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
  /** iCloud 云端占位：真实字节未落地，缩略图 / 预览要先触发下载再读 */
  cloudPlaceholder: boolean;
};

/** 一次目录扫描的结果 */
export type DirListing = {
  /** 当前目录的绝对路径 */
  path: string;
  /** 当前目录名 */
  name: string;
  /** 父目录绝对路径；已经是文件系统根时为 null */
  parent: string | null;
  /** 子文件夹（按修改时间新的在前） */
  folders: FolderEntry[];
  /** 直属应用包（`.app`，按修改时间新的在前）；单独成列，不混进文件夹 */
  apps: AppEntry[];
  /** 直属文件（先按类别、同类别内按修改时间新的在前） */
  files: FileEntry[];
};

/** 以点开头的隐藏条目不进列表，避免把系统文件铺到页面上 */
const isHiddenName = (name: string): boolean => name.startsWith('.');

/** 按扩展名归类文件名：大小写不敏感；扩展名不在任何白名单内落 `other` */
const categoryForName = (name: string): FileCategory => {
  const lower = name.toLowerCase();

  for (const [category, extensions] of Object.entries(CATEGORY_EXTENSIONS)) {
    if (extensions.some((ext) => lower.endsWith(ext))) {
      return category as FileCategory;
    }
  }

  return 'other';
};

/** 文件名扩展名是否属于视频分类：媒体接口只放视频，分类规则与列表共用这一份 */
export const isVideoFileName = (name: string): boolean =>
  categoryForName(name) === 'video';

/** 文件名扩展名是否属于图片分类：图片预览接口据此收口，规则与列表共用这一份 */
export const isImageFileName = (name: string): boolean =>
  categoryForName(name) === 'image';

/** 文件名扩展名是否属于 Markdown 分类：内置预览的读接口据此收口 */
export const isMarkdownFileName = (name: string): boolean =>
  categoryForName(name) === 'markdown';

/**
 * VSCode 能直接打开的文本类扩展名（小写、带点）：源码 / 配置 / 标记 / 日志都算。
 * 列表据此只给这些文件挂「在 VSCode 中打开」；二进制格式（PDF、Office、压缩包、
 * 音视频 / 图片）不进这里——交给 VSCode 只会看到乱码。Markdown 虽然是文本，
 * 但页面默认走内置预览，同样不收。
 */
const EDITOR_EXTENSIONS: readonly string[] = [
  '.txt', '.text', '.log', '.csv', '.tsv',
  '.json', '.jsonc', '.json5', '.yaml', '.yml', '.toml',
  '.ini', '.conf', '.config', '.properties', '.env', '.xml', '.svg',
  '.diff', '.patch', '.tex', '.rst', '.adoc',
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts',
  '.vue', '.svelte', '.astro', '.html', '.htm',
  '.css', '.scss', '.sass', '.less', '.styl',
  '.sh', '.bash', '.zsh', '.fish', '.ps1', '.bat', '.cmd',
  '.py', '.rb', '.go', '.rs', '.java', '.kt', '.kts', '.swift',
  '.c', '.h', '.cc', '.cpp', '.hpp', '.cs', '.php', '.lua', '.pl',
  '.r', '.dart', '.scala', '.clj', '.ex', '.exs', '.erl', '.hs',
  '.jl', '.nim', '.zig', '.sql', '.graphql', '.gql', '.proto', '.prisma',
];

/** 没有扩展名、但一看就是文本的常见文件名（Makefile / Dockerfile 这类） */
const EDITOR_BASENAMES: readonly string[] = [
  'Makefile',
  'Dockerfile',
  'LICENSE',
  'LICENCE',
  'README',
  'CHANGELOG',
  'AUTHORS',
  'CONTRIBUTING',
  'CODEOWNERS',
  'Procfile',
  'Caddyfile',
  'Gemfile',
  'Rakefile',
  'Vagrantfile',
];

const EDITOR_BASENAME_SET = new Set(
  EDITOR_BASENAMES.map((name) => name.toLowerCase()),
);

/** 这个文件能不能交给 VSCode 打开：只按文件名判，不读内容 */
export const isEditorOpenableName = (name: string): boolean => {
  const lower = name.toLowerCase();

  return (
    EDITOR_EXTENSIONS.some((ext) => lower.endsWith(ext)) ||
    EDITOR_BASENAME_SET.has(lower)
  );
};

/**
 * 解析并校验入参目录：展开 `~` 为用户主目录，其余必须是绝对路径。
 * 相对路径不收——拼到进程 cwd 上得到的目录不是用户意图里的那个位置。
 */
export const resolveDir = (input: string): string => {
  const trimmed = input.trim();

  if (!trimmed) {
    throw new Error('请输入要打开的目录路径');
  }

  if (trimmed.startsWith('~')) {
    return path.resolve(path.join(homedir(), trimmed.slice(1)));
  }

  if (!path.isAbsolute(trimmed)) {
    throw new Error('目录路径必须是绝对路径');
  }

  return path.resolve(trimmed);
};

/** 同名冲突：目标位置已有同名条目，调用方按 409 收口，不覆盖 */
export class EntryConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EntryConflictError';
    this.code = 'EEXIST';
  }

  code: string;
}

/** 读盘 / 写盘错误 → HTTP 状态码；认不出的按 500 处理 */
export const statusForReadError = (error: unknown): number => {
  const code = errorCode(error);

  if (code === 'ENOENT' || code === 'ENOTDIR') {
    return 404;
  }

  if (code === 'EACCES' || code === 'EPERM') {
    return 403;
  }

  if (code === 'EEXIST') {
    return 409;
  }

  if (code === 'EINVAL') {
    return 400;
  }

  if (code === 'EFBIG') {
    return 413;
  }

  return 500;
};

/** 把读盘错误归成页面能直接读懂的原因；原始错误码随错误一起保留，供状态码归类 */
export const toReadError = (error: unknown, dir: string): Error => {
  const code = errorCode(error);
  const message = (() => {
    switch (code) {
      case 'ENOENT':
        return `目录不存在：${dir}`;
      case 'ENOTDIR':
        return `路径不是目录：${dir}`;
      case 'EACCES':
      case 'EPERM':
        return `没有权限读取目录：${dir}`;
      default:
        return error instanceof Error ? error.message : '读取目录失败';
    }
  })();

  const wrapped = new Error(message) as Error & { code?: string };

  if (code) {
    wrapped.code = code;
  }

  return wrapped;
};

/** 可进列表的条目：既不是隐藏项，也不是符号链接 */
const isListedEntry = (entry: Dirent): boolean =>
  !entry.isSymbolicLink() && !isHiddenName(entry.name);

/** 读一层目录的条目；读不到按空目录处理 */
const readEntries = async (dir: string): Promise<Dirent[]> => {
  try {
    return await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
};

/** 同级文件夹扫描的并发上限：根目录十几个大目录串行扫要好几秒，开几路能压到一秒内又不打满磁盘 */
const FOLDER_SCAN_CONCURRENCY = 4;

/** 固定并发地跑一组异步任务，结果按输入顺序返回；单个任务失败按调用方的语义处理 */
const mapWithConcurrency = async <T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> => {
  const results = new Array<R>(items.length);
  let next = 0;

  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next;

      next += 1;
      results[index] = await run(items[index]);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );

  return results;
};

/**
 * 扫描一个文件夹：直属条目数（文件夹 + 文件 + 应用包，不含隐藏项）、
 * 内部出现过的文件分类，以及直属有没有应用包。分类按层往下找，各档都见到就提前结束，
 * 累计到预算上限或走完层数上限时按已发现的算——只服务于类型筛选的「露不露出这个文件夹」。
 * 读不到按空文件夹处理。
 */
const scanFolder = async (
  dir: string,
): Promise<{
  itemCount: number;
  imageEntryCount: number;
  categories: FileCategory[];
  hasApps: boolean;
  updatedMs: number;
}> => {
  // 应用包常是符号链接，这一层不能按 `isListedEntry` 把符号链接全丢掉
  const entries = (await readEntries(dir)).filter(
    (entry) => !isHiddenName(entry.name),
  );
  const found = new Set<FileCategory>();
  const folders: string[] = [];
  /** 直属子目录名 → 深层是否扫到过图片：背景弹窗按它决定子目录露不露出 */
  const folderHasImage = new Map<string, boolean>();
  let itemCount = 0;
  let directImages = 0;
  let hasApps = false;

  for (const entry of entries) {
    if (entry.isSymbolicLink() && !isAppBundleName(entry.name)) {
      continue;
    }

    if (entry.isDirectory() || entry.isSymbolicLink()) {
      itemCount += 1;

      // 应用包按一条应用算，不往包里面扫：包里动辄几千个文件，分类也没有意义
      if (isAppBundleName(entry.name)) {
        found.add('app');
        hasApps = true;
        continue;
      }

      if (entry.isDirectory()) {
        const subPath = path.join(dir, entry.name);
        folders.push(subPath);
        folderHasImage.set(subPath, false);
      }

      continue;
    }

    if (entry.isFile()) {
      itemCount += 1;
      const category = categoryForName(entry.name);
      found.add(category);
      if (category === 'image') {
        directImages += 1;
      }
    }
  }

  let frontier = folders;
  let budget = FOLDER_CATEGORY_BUDGET;

  /** 深层子目录 → 直属子目录的归属：扫到图片时向上回写到直属那一层 */
  const ownerOf = new Map<string, string>();
  folders.forEach((subPath) => ownerOf.set(subPath, subPath));

  for (
    let depth = 1;
    depth <= FOLDER_CATEGORY_DEPTH &&
    budget > 0 &&
    frontier.length > 0 &&
    found.size < CATEGORY_ORDER.length;
    depth += 1
  ) {
    const next: string[] = [];

    for (const current of frontier) {
      for (const entry of await readEntries(current)) {
        if (!isListedEntry(entry)) {
          continue;
        }

        if (budget <= 0) {
          break;
        }

        budget -= 1;

        if (entry.isFile()) {
          const category = categoryForName(entry.name);
          found.add(category);
          if (category === 'image') {
            const owner = ownerOf.get(current);
            if (owner !== undefined) {
              folderHasImage.set(owner, true);
            }
          }
        } else if (entry.isDirectory()) {
          // 深层遇到的 .app 同样只算一档分类，不再往里扫
          if (isAppBundleName(entry.name)) {
            found.add('app');
          } else {
            const subPath = path.join(current, entry.name);
            next.push(subPath);
            ownerOf.set(subPath, ownerOf.get(current) ?? current);
          }
        }
      }

      if (budget <= 0) {
        break;
      }
    }

    frontier = next;
  }

  const updatedMs = await stat(dir).then(
    (info) => info.mtimeMs,
    () => 0,
  );

  const imageEntryCount =
    directImages + [...folderHasImage.values()].filter(Boolean).length;

  return {
    categories: CATEGORY_ORDER.filter((category) => found.has(category)),
    hasApps,
    imageEntryCount,
    itemCount,
    updatedMs,
  };
};

/**
 * Finder 的「应用程序」不是单个物理目录：`/Applications` 同层还会显示
 * `/System/Applications` 里的系统自带应用（图书、备忘录、音乐…）。
 * 打开前者时把后者的应用并进来，与 Finder 看到的条目保持一致。
 */
const COMPANION_APP_DIRS: Readonly<Record<string, string>> = {
  '/Applications': '/System/Applications',
};

/** 读一个目录里的 `.app` 条目；目录读不到按空数组，单个包解析失败跳过 */
const describeAppsInDirectory = async (dir: string): Promise<AppEntry[]> => {
  const entries = await readEntries(dir);
  const apps: AppEntry[] = [];

  for (const entry of entries) {
    if (isHiddenName(entry.name) || !isAppBundleName(entry.name)) {
      continue;
    }

    const app = await describeAppEntry(path.join(dir, entry.name), entry.name);

    if (app !== null) {
      apps.push(app);
    }
  }

  return apps;
};

/** 合并两批应用条目：同名（不区分大小写）只保留先出现的那条 */
export const mergeAppEntries = (
  apps: AppEntry[],
  extra: AppEntry[],
): AppEntry[] => {
  const names = new Set(apps.map((app) => app.name.toLowerCase()));

  return [
    ...apps,
    ...extra.filter((app) => {
      const name = app.name.toLowerCase();

      if (names.has(name)) {
        return false;
      }

      names.add(name);

      return true;
    }),
  ];
};

/**
 * 扫描一个目录：子文件夹直属条目数 + 直属文件的大小与修改时间。
 * 单个条目读不到就跳过，不影响同级其它条目；目录本身读不到时抛错给路由壳归类。
 */
export const listDirectory = async (input: string): Promise<DirListing> => {
  const dir = resolveDir(input);

  let entries: Dirent[];

  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    throw toReadError(error, dir);
  }

  const folderSources: { name: string; path: string }[] = [];
  let apps: AppEntry[] = [];
  const files: FileEntry[] = [];

  for (const entry of entries) {
    if (isHiddenName(entry.name)) {
      continue;
    }

    const entryPath = path.join(dir, entry.name);

    // 应用包既是目录、又通常是符号链接：先按应用识别，识别不出（例如只是个普通文件）再落回文件
    if (isAppBundleName(entry.name)) {
      const app = await describeAppEntry(entryPath, entry.name);

      if (app !== null) {
        apps.push(app);
        continue;
      }
    }

    if (entry.isSymbolicLink()) {
      continue;
    }

    if (entry.isDirectory()) {
      folderSources.push({ name: entry.name, path: entryPath });
      continue;
    }

    if (entry.isFile()) {
      try {
        const info = await stat(entryPath);

        files.push({
          name: entry.name,
          path: entryPath,
          size: info.size,
          updatedAt: info.mtime.toISOString(),
          updatedMs: info.mtimeMs,
          category: categoryForName(entry.name),
          editorOpenable: isEditorOpenableName(entry.name),
          cloudPlaceholder: await isCloudPlaceholder(entryPath),
        });
      } catch {
        // 单文件 stat 失败就跳过这一条，目录里其它条目照常展示。
      }
    }
  }

  const companionDir = COMPANION_APP_DIRS[dir];

  if (companionDir !== undefined) {
    apps = mergeAppEntries(apps, await describeAppsInDirectory(companionDir));
  }

  const folders = await mapWithConcurrency(
    folderSources,
    FOLDER_SCAN_CONCURRENCY,
    async (source) => ({
      name: source.name,
      path: source.path,
      ...(await scanFolder(source.path)),
    }),
  );

  // 文件夹 / 应用各按修改时间新的在前；文件先按类别成段、再按修改时间。
  // 表格与网格都按「文件夹 → 应用 → 文件」组装，所以同类条目自然连在一起
  folders.sort(compareByUpdatedDesc);
  apps.sort(compareByUpdatedDesc);
  files.sort(compareFilesByCategoryThenUpdated);

  const parent = path.dirname(dir) === dir ? null : path.dirname(dir);

  return { apps, folders, name: path.basename(dir), parent, path: dir, files };
};

/**
 * 推出外接盘不在这一层：那是「释放本进程句柄 → 安全卸载 → 列占用者」的一整条流程，
 * 见 `files-volume.ts`。store 只管路径校验与列表 / 写盘。
 */

/** 未指定目录时的默认起点：当前用户主目录 */
export const homeDirectory = (): string => homedir();

/** 新建文件夹的默认名；重名时依次追加 2、3… */
const DEFAULT_FOLDER_NAME = '未命名文件夹';

/** 校验条目名：去首尾空白；拒收空名、路径分隔符、单双点与点开头的隐藏名 */
const resolveEntryName = (raw: string): string => {
  const name = raw.trim();

  if (!name) {
    throw new Error('名称不能为空');
  }

  if (name.includes('/') || name.includes('\\')) {
    throw new Error('名称不能包含路径分隔符');
  }

  if (name === '.' || name === '..') {
    throw new Error('名称不能是 . 或 ..');
  }

  if (name.startsWith('.')) {
    throw new Error('名称不能以点开头');
  }

  if (name.length > 255) {
    throw new Error('名称过长');
  }

  return name;
};

/** 路径是否已存在；失效软链也占用名称 */
const pathExists = async (target: string): Promise<boolean> => {
  try {
    await lstat(target);

    return true;
  } catch (error) {
    if (errorCode(error) === 'ENOENT') {
      return false;
    }

    throw error;
  }
};

/** Node 的 rename 会覆盖目标。让内核一次完成排他检查与移动，不支持时直接失败。 */
const EXCLUSIVE_RENAME = `
import ctypes, os, sys
lib = ctypes.CDLL(None, use_errno=True)
src, dst = map(os.fsencode, sys.argv[1:])
if sys.platform == 'darwin':
    result = lib.renamex_np(src, dst, 4)  # RENAME_EXCL
else:
    result = lib.renameat2(-100, src, -100, dst, 1)  # AT_FDCWD, RENAME_NOREPLACE
print(ctypes.get_errno() if result else 0)
`;

const renameExclusive = async (source: string, target: string): Promise<void> => {
  const { stdout } = await execFileAsync('python3', ['-I', '-c', EXCLUSIVE_RENAME, source, target]);
  const errno = Number(stdout.trim());

  if (errno === 0) {
    return;
  }

  const code = getSystemErrorName(-errno);

  if (code === 'EEXIST' || code === 'ENOTEMPTY') {
    throw new EntryConflictError(`已存在同名条目：${path.basename(target)}`);
  }

  throw Object.assign(new Error(`移动失败：${code}`), { code });
};

/** 在目录里找一个不重名的文件夹名：基础名被占用就依次追加 2、3… */
const uniqueFolderName = async (
  dir: string,
  base: string,
): Promise<string> => {
  const entries = await readdir(dir, { withFileTypes: true });
  const taken = new Set(entries.map((entry) => entry.name));

  if (!taken.has(base)) {
    return base;
  }

  let index = 2;

  while (taken.has(`${base} ${index}`)) {
    index += 1;
  }

  return `${base} ${index}`;
};

/**
 * 在指定目录下新建文件夹；目录由 `resolveDir` 校验。返回新建条目的摘要，
 * 初始直属条目数为 0。默认名重名时自动追加序号，不覆盖已有文件夹。
 */
export const createFolder = async (dirInput: string): Promise<FolderEntry> => {
  const dir = resolveDir(dirInput);
  const name = await uniqueFolderName(dir, DEFAULT_FOLDER_NAME);
  const target = path.join(dir, name);

  if (await pathExists(target)) {
    throw new EntryConflictError(`已存在同名文件夹：${name}`);
  }

  await mkdir(target);
  const created = await stat(target).catch(() => null);

  return {
    categories: [],
    hasApps: false,
    imageEntryCount: 0,
    itemCount: 0,
    name,
    path: target,
    updatedMs: created?.mtimeMs ?? 0,
  };
};

/**
 * 重命名一条文件夹或文件；新名校验通过后，目标位置已有同名条目则按冲突拒绝，不覆盖。
 * 返回重命名后的路径与名字。
 */
export const renameEntry = async (
  entryPath: string,
  rawName: string,
): Promise<{ name: string; path: string }> => {
  const source = path.resolve(entryPath);
  const name = resolveEntryName(rawName);

  let sourceInfo;

  try {
    sourceInfo = await stat(source);
  } catch (error) {
    throw toReadError(error, source);
  }

  if (!sourceInfo.isDirectory() && !sourceInfo.isFile()) {
    throw new Error('只能重命名文件夹或常规文件');
  }

  const target = path.join(path.dirname(source), name);

  await renameExclusive(source, target);

  return { name, path: target };
};

/**
 * 把一条文件夹或文件移动到目标目录；目标位置已有同名条目则按冲突拒绝，不覆盖。
 * 文件夹不能移动到它自身或其子文件夹内。
 */
export const moveEntry = async (
  sourceInput: string,
  targetDirInput: string,
): Promise<void> => {
  const source = path.resolve(sourceInput);
  const targetDir = resolveDir(targetDirInput);

  let sourceInfo;

  try {
    sourceInfo = await stat(source);
  } catch (error) {
    throw toReadError(error, source);
  }

  const target = path.join(targetDir, path.basename(source));

  if (
    sourceInfo.isDirectory() &&
    (target === source || target.startsWith(`${source}${path.sep}`))
  ) {
    throw new Error('不能把文件夹移动到它自身或其子文件夹内');
  }

  await renameExclusive(source, target);
};

/**
 * 删除一条条目：文件夹连同内部全部内容递归删除，文件直接删除；不可恢复。
 * 只允许删文件夹或常规文件，不存在的路径按 404 收口。
 */
export const deleteEntry = async (entryPath: string): Promise<void> => {
  const source = path.resolve(entryPath);

  let sourceInfo;

  try {
    sourceInfo = await stat(source);
  } catch (error) {
    throw toReadError(error, source);
  }

  if (!sourceInfo.isDirectory() && !sourceInfo.isFile()) {
    throw new Error('只能删除文件夹或常规文件');
  }

  await rm(source, { recursive: true });
};

/** 系统目录选择器返回值：选中给绝对路径，用户取消给 cancelled */
export type PickedDir = { path: string } | { cancelled: true };

/** 判断 osascript 报错是不是用户在选择框里点了取消（Apple 错误码 -128） */
const isCancelError = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const record = error as { message?: string; stderr?: string };
  const text = `${record.message ?? ''} ${record.stderr ?? ''}`;

  return text.includes('-128') || /cancel/i.test(text);
};

/** AppleScript 字符串转义：反斜杠与双引号先转义，避免路径里的特殊字符打断脚本 */
const appleScriptString = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/**
 * 拼选择器 AppleScript：`defaultDir` 传入时先把它设为默认位置，选择框打开即停在该目录；
 * 传空则不带默认位置，从用户主目录开始。路径里的反斜杠与双引号先转义。
 */
export const buildPickerScript = (defaultDir?: string): string =>
  defaultDir
    ? [
        `set defaultDir to POSIX file "${appleScriptString(defaultDir)}"`,
        'set picked to (choose folder with prompt "选择要浏览的目录" default location defaultDir)',
        'POSIX path of picked',
      ].join('\n')
    : 'POSIX path of (choose folder with prompt "选择要浏览的目录")';

/**
 * 调起 macOS 系统目录选择框，返回选中目录的 POSIX 绝对路径；
 * 用户取消选择时返回 cancelled，不按失败处理。
 * `defaultDir` 传入时选择框默认定位到该目录；传空则从用户主目录开始。
 */
export const pickDir = async (defaultDir?: string): Promise<PickedDir> => {
  const native = await pickNativeDirectory(defaultDir).catch(() => null);

  if (native !== null) {
    return native;
  }

  /** 原生面板不可用（无编译器 / 非 macOS）时回落到 AppleScript */
  const script = buildPickerScript(defaultDir);

  try {
    const { stdout } = await execFileAsync('osascript', ['-e', script]);
    const picked = stdout.trim();

    return picked ? { path: picked } : { cancelled: true };
  } catch (error) {
    if (isCancelError(error)) {
      return { cancelled: true };
    }

    throw error;
  }
};
