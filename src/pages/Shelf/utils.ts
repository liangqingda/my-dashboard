/**
 * 置物架页的拼装口径：一条架条目对到瓦片上只有三件事要看——有没有封面可摆、
 * 图取哪个文件、图源盒用哪一档；另外还要算出它落在「技术 > 笔记 > 文件夹链」的哪一段。
 * 判据写在这里，页面只按顺序拼条目。
 */

import type { GridTileMediaBox } from '@/components/panels/GridTile/types';
import { trailUrlOf } from '@/components/panels/CollectionGrid/utils/trail-url';
import type { ShelfEntry, ShelfWindowKind } from '@/shelf/types';
import { locateNavPage } from '@/layouts/Sidebar/utils';
import type { NavLinkItem } from '@/layouts/Sidebar/types';
import { buildQueryUrl } from '@/utils/route-query';
import type { MediaCoverKind, MediaCoverSlot } from '@/utils/media-cover';
import type { ShelfSourceFolder } from '@/shelf/utils/shelf-source-group';
import { shelfSourceFolders, shelfSourcePage } from '@/shelf/utils/shelf-source-group';

import { DIR_QUERY_PARAM } from '@/pages/Files/constants';

/** 窗口种类 → 封面档认的媒体类型：只有视频 / 图片条目有封面可言 */
export const shelfMediaKind = (kind: ShelfWindowKind): MediaCoverKind | null => {
  if (kind === 'video-preview') {
    return 'video';
  }

  return kind === 'image-preview' ? 'image' : null;
};

/**
 * 媒体条目的当前那一个文件：快照记的是 `activeId`（文件绝对路径），
 * 名称与取图地址都从它推导，所以瓦片的图源不必另存一份。
 */
export const shelfMediaPath = (entry: ShelfEntry): string | null => {
  if (entry.kind !== 'video-preview' && entry.kind !== 'image-preview') {
    return null;
  }

  return entry.snapshot.activeId;
};

/**
 * 图源盒：只有播放器图标是方形图源、收成方盒，其余（缩略图 / 视频帧 / 种类图标）都铺满 16:10。
 * 文件页「摆种类图标就把盒收成小方块」那一档不跟过来——架里条目少、名称短，
 * 图源铺满更好认（同一页里也就不再出现两种格高）。
 */
export const shelfMediaBox = (
  slot: MediaCoverSlot | null,
): GridTileMediaBox => (slot === 'app-icon' ? 'square' : 'fill');

/** 分组段：菜单分组 / 页面 / 文件所在文件夹；图标只有菜单那两段有（取侧栏同一颗） */
export type ShelfGroupSegment = {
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

/**
 * 这一篇收进架时页面记下的层级键链（`category:句子基础,category:句子基础/句子成分` 那种）。
 * 键里的前缀与父层是页面树自己的口径，从相对路径推不出来，所以只能由页面在收架时顺手记。
 */
const shelfTrailKeys = (entry: ShelfEntry): readonly string[] | undefined =>
  entry.kind === 'markdown-preview' ? entry.snapshot.trailKeys : undefined;

/**
 * 文件夹段键的口径：分类层级键（`category:` + 逐层累进的目录名）或列键（目录名本身就是键）。
 * 两种都由页面自己的建树函数拼，这里只是照抄口径，供没记键链的旧条目兜底。
 */
type FolderKeyStyle = 'category' | 'column';

/**
 * 路由 → 这一页文件夹段的键口径。只登记「键能纯从目录名推出来」的页：
 * 学习页 / 语法页 / 技术方案三页是分类层级键（技术笔记还挂过父组时才推不准，眼下没有父组），
 * 英语复习笔记是列键（目录名与分类键同一个；「已归档」这一格是虚拟列，那条会落到原分类上）。
 * 推不准的页别登记——那几段宁可只展示，也不跳到错的地方。
 */
const FOLDER_KEY_STYLES: Readonly<Partial<Record<string, FolderKeyStyle>>> = {
  '/english/grammar': 'category',
  '/english/review-notes': 'column',
  '/tech/frontier': 'category',
  '/tech/interviews': 'category',
  '/tech/solutions': 'category',
  '/tech/study': 'category',
};

/**
 * 文件夹链对应的层级键链：收架时页面记过就照用，记过但比文件夹链短（这篇挪过目录）就当没有；
 * 没记过（这份口径上线之前收的旧条目、分节条目）按页面登记的键口径推一遍，点文件夹仍能到那一层。
 */
const folderKeysOf = (
  entry: ShelfEntry,
  page: string,
  folders: readonly ShelfSourceFolder[],
): readonly string[] | null => {
  const recorded = shelfTrailKeys(entry);

  if (recorded !== undefined) {
    return recorded.length >= folders.length ? recorded : null;
  }

  const style = FOLDER_KEY_STYLES[page];

  if (style === undefined || folders.length === 0) {
    return null;
  }

  const names = folders.map(({ label }) => label);

  return style === 'column'
    ? names
    : names.map((_, index) => `category:${names.slice(0, index + 1).join('/')}`);
};

/**
 * 一条架条目的分组路径：菜单分组 > 页面 > 文件夹链（如「技术 > 笔记 > Python > 运行与项目环境」）。
 * 每一段都带回自己的去处：段头里点上就能进那一页 / 那一层。
 * 路由不在菜单里时（不在侧栏登记过的页）退回原路由文字，仍可读、也不与别的页混组。
 * 文件夹链本身（以及「哪些条目算同一组」的键）来自 `@/shelf/utils/shelf-source-group`：
 * 设置里的「切换范围 = 组内」读的是同一份，所以视觉上的分组就是按箭头会走的那一组。
 */
export const shelfGroupTrail = (entry: ShelfEntry): ShelfGroupSegment[] => {
  /**
   * 来源页按**内容归属**算（`shelfSourcePage`），不拿条目记的收起路由：
   * 架窗里收回来的条目可能是在置物架页上收的，那段就会显示成「置物架」。
   */
  const sourcePage = shelfSourcePage(entry);
  const nav = locateNavPage(sourcePage);
  /** 落地页：菜单页取登记的路由，没登记的页面就用路由原文——段照样能点回它自己 */
  const pageRoute = nav === null ? sourcePage : nav.page.to;
  /** 文件夹段的键带上完整前缀：同名文件夹落在不同层时仍是两段 */
  const folders = shelfSourceFolders(entry);
  /**
   * 文件夹段能不能点：有键链（收架时记过，或按页面口径推得出来）且不比文件夹链短。
   * 键链可以更长——技术笔记的分类还挂在 `group:` 父组下，路径里没有这一层；
   * 按尾部对齐各段（见下面的 `keyDepthOf`），短的说明这份快照对不上树，整段退回只展示。
   */
  const folderKeys = folderKeysOf(entry, pageRoute, folders);
  /**
   * 第 i 段文件夹在键链里的落位：键链比文件夹链多出来的那几层是上级（父组）。
   * 只有笔记篇按键链落位，文件页那几段用的是绝对目录。
   */
  const keyDepthOf = (index: number): number =>
    (folderKeys?.length ?? 0) - folders.length + index + 1;

  /** 一段文件夹点了去哪：文件页按绝对目录拼目录参数，笔记页按层级键链回退到那一层 */
  const folderTargetOf = (
    folder: ShelfSourceFolder,
    index: number,
  ): string | undefined => {
    if (folder.dir !== undefined) {
      return buildQueryUrl(pageRoute, '', DIR_QUERY_PARAM, folder.dir);
    }

    if (folderKeys === null) {
      return undefined;
    }

    return trailUrlOf(pageRoute, folderKeys.slice(0, keyDepthOf(index)));
  };

  const pageSegment: ShelfGroupSegment =
    nav === null
      ? { key: `page:${sourcePage}`, label: sourcePage, to: pageRoute }
      : {
          icon: nav.page.icon,
          key: `page:${nav.page.key}`,
          label: nav.page.label,
          to: pageRoute,
        };

  const folderSegments: ShelfGroupSegment[] = folders.map((folder, index) => {
    /* 点文件夹进的是页面「打开到这一层」的地址：与页面里点路径回退用的是同一个 query */
    const to = folderTargetOf(folder, index);

    return {
      key: `dir:${folders
        .slice(0, index + 1)
        .map(({ label }) => label)
        .join('/')}`,
      label: folder.label,
      ...(to === undefined ? {} : { to }),
    };
  });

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
