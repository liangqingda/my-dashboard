/**
 * 集合网格的入参：文件夹 / 条目两种瓦片 + 顶部路径条。
 * 页面只给「这一层有哪些文件夹、哪些条目」与打开动作，瓦片外观、列宽与间距都由组件锁定，
 * 各笔记页看到的才是同一套浏览形态（与文件页网格同一档观感）。
 */

import type { Ref, ReactNode } from 'react';

import type { AirdropTarget } from '@/contracts/files';
import type {
  GridTileMediaBox,
  GridTileTag,
} from '@/components/panels/GridTile/types';
import type { GroupOpenDefault, GroupOpenState } from '@/hooks/useGroupCollapse';

/** 路径条上的一段：除最后一段（当前文件夹）外都可点回那一层 */
export type CollectionTrailItem = {
  /** 这一层文件夹的键：同一路径里唯一，用作渲染键 */
  key: string;
  /** 段名 */
  label: string;
  /** 点回这一层；最后一段不传，只展示 */
  onClick?: () => void;
};

/** 网格里的一个文件夹（分类 / 目录 / 分组） */
export type CollectionFolder = {
  /** 同一父级内唯一的键 */
  key: string;
  /** 文件夹名：两行封顶，放不下时省略、悬停弹全文 */
  label: string;
  /** 计数：这棵子树里的条目数（没有子文件夹时就是直属条数） */
  count: number;
};

/**
 * 条目的悬停复制：值由页面按自己的口径给——笔记给相对路径，知识库给记录 ID。
 * 组件只负责「浮一颗复制按钮、把 `text` 写进剪贴板」，不判值是什么。
 */
export type CollectionEntryCopy = {
  /** 按钮含义与默认 tooltip，如「复制相对路径」「复制记录 ID」 */
  label: string;
  /** 点下去写进剪贴板的原文 */
  text: string;
};

/**
 * 条目的置物架入口：在不在架里、点下去做什么都由页面给
 * （`onToggle` 收到的就是那颗按钮本体，当飞入动画的起点），组件只画这一颗。
 */
export type CollectionEntryShelf = {
  /** 这一篇已经在置物架里：那颗按钮换成「从置物架移除」 */
  shelved: boolean;
  /** 加入 / 移出置物架 */
  onToggle: (sourceEl: HTMLElement | null) => void;
};

/** 条目所属的类型段：分组展示时按它切段（笔记 / 目录 / 错题 / 已归档 …） */
export type CollectionEntryGroup = {
  /** 段键：同一层内唯一，收起集合按它记 */
  key: string;
  /**
   * 段名，画在段头上：一段文字（类型名），或一段只展示的分段路径
   * （置物架页给「技术 > 笔记 > 文件夹链」，带菜单图标）。
   */
  label: ReactNode;
  /**
   * 段头是否已经说明了瓦片类型：默认 `true`——分组时段头就是类型名，瓦片末行不再重复压同名徽标。
   * 段头写的是路径、不说明类型时传 `false`，末行徽标（如「已就绪」）照旧保留。
   */
  hideTag?: boolean;
  /**
   * 段名里自带可点控件（置物架页那条能跳转的路径）：段头不再是整行按钮，
   * 折叠只由左侧箭头承担，点段名里的路径去对应位置。
   */
  labelInteractive?: boolean;
};

/** 网格里的一个条目（一篇笔记 / 一条记录） */
export type CollectionEntry = {
  /** 唯一条目键 */
  key: string;
  /** 名称：两行封顶，放不下时省略、悬停弹全文 */
  title: string;
  /**
   * 图源图标：条目不是「一篇笔记」时由页面按类型给一枚（置物架页的图片 / 视频 / 记录 / 命令），
   * 样式由页面自己给。不给走默认的文档图标。
   */
  icon?: ReactNode;
  /**
   * 图源盒形态（`GridTile` 的四档，默认铺满 16:10）：条目摆的不一定是图标——
   * 置物架页的图片 / 视频条目摆的是缩略图、播放器图标，盒形态得跟着文件页的封面档走，
   * 摆种类图标时收成小方盒、摆播放器图标时走方盒，两页才是同一套观感。
   */
  mediaBox?: GridTileMediaBox;
  /** 名称下的补充信息（更新时间这类单行文字），不传就不占这一行 */
  meta?: string;
  /**
   * 末行的状态徽标（已掌握 / 已归档 / 学习状态 / 知识点类型）：排在 `meta` 之后，
   * 两者都在时中间隔一条短竖线。传文案与语义色，外壳统一渲染成 Badge；不传就没有。
   * 分组展示时由外壳统一收起——段头已经写着这个类型，瓦片里不再重复一遍。
   */
  tag?: GridTileTag;
  /**
   * 这一条在页面上的「那一格」叫什么（`data-content-anchor`）：弹窗 / 置物架窗关掉时按它
   * 现查「现在这一条」此刻的位置，缩回的是这一格（见 `@/utils/content-anchor`）。
   * 值给内容键（文件路径 / 笔记相对路径 / 记录 id / 媒体路径），不给就没有这个标记。
   */
  contentAnchor?: string;
  /**
   * 这一条属于哪个类型段：网格打开分组时按它切成可折叠段，平铺时不生效。
   * 不分组的页面可以不给；真开了分组却没给的条目，会一起收进「其它」段，
   * 不会因为缺这一段就从列表里消失。
   */
  group?: CollectionEntryGroup;
  /**
   * 最近更新时间（毫秒）：段与段之间按各段内最新一条倒序，与文件页分组同一口径。
   * 不给就按 0 算（沉到最后），段内顺序不受影响。
   */
  updatedMs?: number;
  /** 悬停浮在右上角的复制按钮，不传就没有 */
  copy?: CollectionEntryCopy;
  /** 悬停浮在右上角的置物架入口，不传就没有（与复制并排） */
  shelf?: CollectionEntryShelf;
  /**
   * 悬停浮在右上角的隔空投送目标：这一条是本地文件才给（文件绝对路径，或记录仓库 + 相对路径），
   * 不给就没有这一颗；非 macOS / 纯静态托管由按钮自己收掉。
   */
  airdrop?: AirdropTarget;
};

/** 分组展示时段与段的先后：文件夹段在条目段之前，还是条目段全在前、文件夹段垫底 */
export type CollectionGroupOrder = 'folders-first' | 'entries-first';

/**
 * 分组折叠的对外读数与命令：页面要在标题栏放「全部展开」这类开关时用（现只有置物架页）。
 * 折叠状态仍住在网格里（`useGroupCollapse`），页面只拿这份读数算勾选态、按命令摊平 / 收齐。
 */
export type CollectionGroupCollapse = {
  /** 当下有几段可开合：零段时页面那枚开关置灰，别给一个点了没事发生的控件 */
  groupCount: number;
  /** 摊开到什么程度：全都摊开 / 只开了一部分（半选）/ 全都收着 */
  openState: GroupOpenState;
  /** 全部展开：用户明说要全摊开，不再按「只留一组」逐段点 */
  expandAll: () => void;
  /** 全部收起 */
  collapseAll: () => void;
};

/** 集合网格的入参 */
export type CollectionGridProps = {
  /**
   * 顶部路径：第一段是根，最后一段是当前文件夹。
   * 不传就不画路径条（置物架页没有层级可退）。
   */
  trail?: CollectionTrailItem[];
  /** 这一层的文件夹：分组模式下自成「文件夹」段，段位见 `groupOrder` */
  folders: CollectionFolder[];
  /** 这一层的条目 */
  entries: CollectionEntry[];
  /** 文件夹计数的单位，如「篇」「条」 */
  countUnit: string;
  /** 空态：说明这一层为什么什么都没有 */
  empty: {
    message: string;
    description?: string;
  };
  /** 进下一层 */
  onOpenFolder: (key: string) => void;
  /** 打开一个条目 */
  onOpenEntry: (key: string) => void;
  /**
   * 分组展示：文件夹自成「文件夹」段，条目按 `entries[].group` 切成可折叠段。
   * 收起状态不随下钻清空；给了 `collapseStorageKey` 就按页记下来，刷新后保持。
   */
  grouped?: boolean;
  /**
   * 文件夹与条目的先后，分组时的段序与平铺时的瓦片顺序都按它：默认文件夹在前
   * （分类 / 目录是入口，先进目录再看条目）；笔记页把条目当成主角、文件夹只当去下一层的入口时
   * 传 `entries-first`，条目全在前、文件夹垫底。
   */
  groupOrder?: CollectionGroupOrder;
  /**
   * 分组时首次进来展开哪几段：`all` 全都摊开（默认），`first` 只展开顺序上的第一段。
   * 组多、一屏摊不下的页面（置物架页）传 `first`，进页面先只露第一组。
   */
  groupDefaultOpen?: GroupOpenDefault;
  /**
   * 分组时打开某一段是否收起其它已展开的段（手风琴）：默认否，各段各管各的。
   * 只在分组展示下生效；值由页面给（置物架页读系统设置）。
   */
  groupAccordion?: boolean;
  /**
   * 折叠状态一变（含首次挂载、段增减）就把读数与「全部展开 / 收齐」交给页面：
   * 页面在标题栏放「全部展开」勾选项时传（置物架页）。不传则折叠只在本组件内，页面拿不到也改不动。
   */
  onGroupCollapseChange?: (collapse: CollectionGroupCollapse) => void;
  /**
   * 分组收起集合的本地存储键（拼法见 `@/utils/page-storage`）：给了就记进 localStorage，
   * 刷新页面重新进入后还是上次收起的那几段；同一页的表格传同一个键，两档读同一份集合。
   * 不传就只在本会话里记着。
   */
  collapseStorageKey?: string;
  /**
   * 这一页分组段的全集（条目段键，按整页的数据算）：存储里已经不在这份全集里的旧段键会被清掉
   * （某个组从页面上没了，不把它的收起状态一直留着）。「文件夹」段由网格自己补，页面不必写。
   * 数据还没读到时给空数组，这时不清；不传就不清。
   */
  groupKeyUniverse?: readonly string[];
  /** 内部滚动视口：换筛选后由页面把滚动位置拉回顶部 */
  viewportRef?: Ref<HTMLDivElement>;
  /** 正在读取：盖一层轻量遮罩，旧内容留在下面不清空闪烁 */
  loading?: boolean;
  /**
   * 瓦片宽度基准（px）：列数按容器宽度折，列宽不小于它。默认与文件页默认档一致（180）；
   * 图源要看得清、一格的内容比笔记多时（置物架页）传更宽的一档。
   */
  tileWidth?: number;
};
