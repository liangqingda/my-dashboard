/**
 * 一条坞条目在程序坞页上属于「哪一组」：**页面 + 文件所在文件夹链**。
 *
 * 程序坞页按这一段铺瓦片（段头是一条能点进去的路径），系统设置里的「切换范围 = 组内」
 * 也按这一段切——两处必须同一份口径，否则「同一组」在页面上和按箭头时说的是两件事：
 * 页面上一格一格分着显示，按「下一个」却跳到了另一组里的条目。
 *
 * 判据只在这里：页面由**内容归属**推（存储域对侧栏入口键，见 `dockSourcePage`），
 * 不拿收起时人站在哪一页——从程序坞页里收的条目会拼成「程序坞 > phrases」；
 * 文件夹链从快照的仓库相对路径取（Markdown 系列），
 * 文件页收进来的图片 / 视频只有机器绝对路径，按面包屑同一口径取根之后的分段；
 * 其余种类（记录、命令清单）只有页面这一段，于是同一页的这类条目算一组。
 */

import { locateNavKey } from '@/layouts/Sidebar/utils';
import { NOTES_STORAGE_SCOPE as TECH_NOTES_STORAGE_SCOPE } from '@/tech/records/constants';

import { FILES_STORAGE_SCOPE } from '@/pages/Files/constants';
import { describePathRoot, parentDirOf } from '@/pages/Files/utils/files';

import type { DockEntry } from '../types';

/**
 * 快照报出的存储域：笔记与媒体条目都记着，记录 / 命令清单没有。
 * 它说的是「这条内容属于哪个仓库 / 页面」，比收起时人站在哪一页更可靠。
 */
const dockStorageScope = (entry: DockEntry): string | undefined =>
  entry.kind === 'record-detail' || entry.kind === 'cli-commands'
    ? undefined
    : entry.snapshot.storageScope;

/** 笔记篇的仓库相对路径首段（`study/…`、`solutions/…`）：技术记录页靠它分到四个入口 */
const noteRootDir = (entry: DockEntry): string | undefined => {
  if (entry.kind !== 'markdown-preview' && entry.kind !== 'markdown-section') {
    return undefined;
  }

  return entry.snapshot.relativePath?.split('/')[0];
};

/**
 * 这条内容属于哪一页（返回侧栏入口键）：**由内容推，不看收起时的路由**。
 *
 * - 笔记页 / 文件页的存储域与侧栏入口键同名（`english-review-notes`、`tech-study`、`files` …），
 *   直接按键反查；
 * - 技术记录页（解决方案 / 面试题 / 前沿动态）共用一个 `tech-notes`，按仓库相对路径首段
 *   补成 `tech-<目录>`（`solutions` → `技术 > 解决方案`）。
 *
 * 推不出来（记录类条目、键不在菜单里）返回 null，由调用方退回条目自己记的来源页。
 */
const dockSourcePageKey = (entry: DockEntry): string | null => {
  const scope = dockStorageScope(entry);

  if (scope === undefined) {
    return null;
  }

  if (locateNavKey(scope) !== null) {
    return scope;
  }

  const root = scope === TECH_NOTES_STORAGE_SCOPE ? noteRootDir(entry) : undefined;
  const key = root === undefined ? null : `tech-${root}`;

  return key !== null && locateNavKey(key) !== null ? key : null;
};

/**
 * 一条坞条目的来源页（路由）：内容归属优先，推不出来才退回收起时所在页面。
 * 页面段与「组内切换」都用它，否则同一件事在页面上和按箭头时说的是两回事
 * （旧写法拿收起时的路由，从程序坞页里收的条目会拼成「程序坞 > phrases」）。
 */
export const dockSourcePage = (entry: DockEntry): string => {
  const key = dockSourcePageKey(entry);

  return (key === null ? null : locateNavKey(key)?.to) ?? entry.page;
};

/**
 * 文件夹链的一段：段名 + 可选的绝对目录。
 * 目录只有文件页那种机器路径有（点它进文件页那一层）；笔记篇按页面层级键链另算，不在这里。
 */
export type DockSourceFolder = {
  label: string;
  dir?: string;
};

/** 条目能报出的仓库相对路径：只有 Markdown 系列的快照记了它（正文不进存储，定位才进） */
const dockRelativePath = (entry: DockEntry): string | undefined => {
  if (entry.kind === 'markdown-preview' || entry.kind === 'markdown-section') {
    return entry.snapshot.relativePath;
  }

  return undefined;
};

/**
 * 媒体条目所在的目录：快照只记 `activeId`（文件绝对路径），目录由它推。
 * 只认文件页收进来的那一条——别的页里看的图与机器目录无关，不该按目录分组。
 */
const dockMediaDir = (entry: DockEntry): string | undefined => {
  if (entry.kind !== 'image-preview' && entry.kind !== 'video-preview') {
    return undefined;
  }

  const { activeId, storageScope } = entry.snapshot;

  return storageScope === FILES_STORAGE_SCOPE ? parentDirOf(activeId) : undefined;
};

/**
 * 文件所属的文件夹链：
 *
 * - 笔记篇按仓库相对路径，去掉首段内容根（`study` / `grammar` / `solutions` …）与文件名，
 *   剩下的就是「运行与项目环境」这一层。
 * - 文件页的图片 / 视频按面包屑同一口径（`describePathRoot`）取根之后的分段，每段带上绝对目录。
 *   主目录那一段省掉（组名已经写着「文件」），卷名与「本机」留着——别的盘上的文件夹才看得出归属。
 */
export const dockSourceFolders = (
  entry: DockEntry,
): readonly DockSourceFolder[] => {
  const relativePath = dockRelativePath(entry);

  if (relativePath !== undefined) {
    return relativePath.startsWith('/')
      ? []
      : relativePath
          .split('/')
          .slice(1, -1)
          .map((label) => ({ label }));
  }

  const dir = dockMediaDir(entry);

  if (dir === undefined) {
    return [];
  }

  const root = describePathRoot(dir);
  const segments =
    root.kind === 'home'
      ? root.segments
      : [{ label: root.label, path: root.path }, ...root.segments];

  return segments.map(({ label, path }) => ({ dir: path, label }));
};

/**
 * 这一条落在哪一段：页面 + 文件夹链，同一条路径上的条目同组。
 * 段的先后与显示名（菜单分组 > 页面 > 文件夹）归程序坞页的 `dockGroupTrail`，
 * 这里只给一个能比较的键，所以两处不会因为一个改段名、一个改判据而对不上。
 */
export const dockSourceKey = (entry: DockEntry): string =>
  [
    dockSourcePage(entry),
    ...dockSourceFolders(entry).map((folder) => folder.label),
  ].join('/');
