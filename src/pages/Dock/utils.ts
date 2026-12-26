/**
 * 程序坞页的拼装口径：一条坞条目对到瓦片上只有三件事要看——有没有封面可摆、
 * 图取哪个文件、图源盒用哪一档；另外还要算出它落在「技术 > 笔记 > 文件夹链」的哪一段。
 * 判据写在这里，页面只按顺序拼条目。
 */

import type { GridTileMediaBox } from '@/components/panels/GridTile/types';
import { trailUrlOf } from '@/components/panels/CollectionGrid/utils/trail-url';
import type { DockEntry, DockWindowKind } from '@/dock/types';
import { locateNavPage } from '@/layouts/Sidebar/utils';
import type { NavLinkItem } from '@/layouts/Sidebar/types';
import type { MediaCoverKind, MediaCoverSlot } from '@/utils/media-cover';

/** 窗口种类 → 封面档认的媒体类型：只有视频 / 图片条目有封面可言 */
export const dockMediaKind = (kind: DockWindowKind): MediaCoverKind | null => {
  if (kind === 'video-preview') {
    return 'video';
  }

  return kind === 'image-preview' ? 'image' : null;
};

/**
 * 媒体条目的当前那一个文件：快照记的是 `activeId`（文件绝对路径），
 * 名称与取图地址都从它推导，所以瓦片的图源不必另存一份。
 */
export const dockMediaPath = (entry: DockEntry): string | null => {
  if (entry.kind !== 'video-preview' && entry.kind !== 'image-preview') {
    return null;
  }

  return entry.snapshot.activeId;
};

/**
 * 图源盒：只有播放器图标是方形图源、收成方盒，其余（缩略图 / 视频帧 / 种类图标）都铺满 16:10。
 * 文件页「摆种类图标就把盒收成小方块」那一档不跟过来——坞里条目少、名称短，
 * 图源铺满更好认（同一页里也就不再出现两种格高）。
 */
export const dockMediaBox = (
  slot: MediaCoverSlot | null,
): GridTileMediaBox => (slot === 'app-icon' ? 'square' : 'fill');

/** 分组段：菜单分组 / 页面 / 文件所在文件夹；图标只有菜单那两段有（取侧栏同一颗） */
export type DockGroupSegment = {
  /** 段键：同一分组路径里唯一，路径条的渲染键与分组的归并键都按它 */
  key: string;
  /** 段名：菜单名或文件夹名 */
  label: string;
  /** 段前图标：菜单分组与页面用侧栏那一枚，文件夹不给 */
  icon?: NavLinkItem['icon'];
  /**
   * 点这一段的去处：分组进它第一个子页、页面进自己、文件夹带上层级键直达那一层。
   * 文件夹段拿不到这一篇的层级键链时不给（那一段就只展示，点不动）。
   */
  to?: string;
};

/** 条目能报出的仓库相对路径：只有 Markdown 系列的快照记了它（正文不进存储，定位才进） */
const dockRelativePath = (entry: DockEntry): string | undefined => {
  if (entry.kind === 'markdown-preview' || entry.kind === 'markdown-section') {
    return entry.snapshot.relativePath;
  }

  return undefined;
};

/**
 * 这一篇收进坞时页面记下的层级键链（`category:句子基础,category:句子基础/句子成分` 那种）。
 * 键里的前缀与父层是页面树自己的口径，从相对路径推不出来，所以只能由页面在收坞时顺手记。
 */
const dockTrailKeys = (entry: DockEntry): readonly string[] | undefined =>
  entry.kind === 'markdown-preview' ? entry.snapshot.trailKeys : undefined;

/**
 * 文件所属的文件夹链：仓库相对路径去掉首段内容根（`study` / `grammar` / `solutions` …）
 * 与文件名，剩下的就是「运行与项目环境」这一层。
 * 绝对路径（文件页的图片 / 视频）不参与——那是机器的目录，不是这一页的归属，只按页面分组。
 */
const dockFolders = (entry: DockEntry): string[] => {
  const relativePath = dockRelativePath(entry);

  if (relativePath === undefined || relativePath.startsWith('/')) {
    return [];
  }

  return relativePath.split('/').slice(1, -1);
};

/**
 * 一条坞条目的分组路径：菜单分组 > 页面 > 文件夹链（如「技术 > 笔记 > Python > 运行与项目环境」）。
 * 每一段都带回自己的去处：段头里点上就能进那一页 / 那一层。
 * 路由不在菜单里时（不在侧栏登记过的页）退回原路由文字，仍可读、也不与别的页混组。
 */
export const dockGroupTrail = (entry: DockEntry): DockGroupSegment[] => {
  const nav = locateNavPage(entry.page);
  /** 落地页：菜单页取登记的路由，没登记的页面就用路由原文——段照样能点回它自己 */
  const pageRoute = nav === null ? entry.page : nav.page.to;
  /** 文件夹段的键带上完整前缀：同名文件夹落在不同层时仍是两段 */
  const folders = dockFolders(entry);
  /**
   * 文件夹段能不能点：收坞时记过键链、且不比文件夹链短（这篇没被挪走）。
   * 键链可以更长——技术笔记的分类还挂在 `group:` 父组下，路径里没有这一层；
   * 按尾部对齐各段（见下面的 `keyDepthOf`），短的说明这份快照对不上树，整段退回只展示。
   */
  const trailKeys = dockTrailKeys(entry);
  const folderKeys =
    trailKeys !== undefined && trailKeys.length >= folders.length
      ? trailKeys
      : null;
  /** 第 i 段文件夹在键链里的落位：键链比文件夹链多出来的那几层是上级（父组） */
  const keyDepthOf = (index: number): number =>
    (folderKeys?.length ?? 0) - folders.length + index + 1;

  const pageSegment: DockGroupSegment =
    nav === null
      ? { key: `page:${entry.page}`, label: entry.page, to: pageRoute }
      : {
          icon: nav.page.icon,
          key: `page:${nav.page.key}`,
          label: nav.page.label,
          to: pageRoute,
        };

  const folderSegments: DockGroupSegment[] = folders.map((folder, index) => ({
    key: `dir:${folders.slice(0, index + 1).join('/')}`,
    label: folder,
    /* 点文件夹进的是页面「打开到这一层」的地址：与页面里点路径回退用的是同一个 query */
    ...(folderKeys === null
      ? {}
      : { to: trailUrlOf(pageRoute, folderKeys.slice(0, keyDepthOf(index))) }),
  }));

  const group = nav === null ? null : nav.group;

  if (group === null) {
    return [pageSegment, ...folderSegments];
  }

  return [
    {
      icon: group.icon,
      key: `group:${group.key}`,
      label: group.label,
      /* 点分组进它第一个子页：与侧栏点父项同一条落点 */
      to: group.children[0]?.to ?? pageRoute,
    },
    pageSegment,
    ...folderSegments,
  ];
};
