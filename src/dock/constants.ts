/**
 * 程序坞的常量：存储键、层级、固定尺寸与动画时长。
 * 层级按「页面 < 弹窗 < 程序坞窗口 < 坞窗内二层弹窗 < 程序坞 < 弹窗内就近弹层 < 通知 < 二次确认」排，
 * 业务侧不再各自写全局 z-index。
 */

import {
  IconFileText,
  IconNotes,
  IconPhoto,
  IconSection,
  IconTerminal2,
  IconVideo,
} from '@tabler/icons-react';

import type { DockWindowKind } from './types';

/** 收起窗口列表的存储键 */
export const DOCK_ENTRIES_STORAGE_KEY = 'app:dock';

/** 程序坞页的路由：这一页本身就在展示坞里的条目，坞条不再露出来 */
export const DOCK_PAGE_PATH = '/dock';

/**
 * 程序坞项目的图标：按窗口种类固定，不随调用方变。
 * 条目只存 `kind`，图标在渲染时查这张表，所以持久化里没有 React 节点。
 */
export const DOCK_KIND_ICON: Record<DockWindowKind, typeof IconFileText> = {
  'markdown-preview': IconFileText,
  'markdown-section': IconSection,
  'record-detail': IconNotes,
  'image-preview': IconPhoto,
  'video-preview': IconVideo,
  'cli-commands': IconTerminal2,
};

/** 种类在条目瓦片上的中文名：一眼认出这一条是图、视频还是记录 */
export const DOCK_KIND_LABEL: Record<DockWindowKind, string> = {
  'markdown-preview': '文档',
  'markdown-section': '区块',
  'record-detail': '记录',
  'image-preview': '图片',
  'video-preview': '视频',
  'cli-commands': '命令',
};

/** 程序坞条展开状态的存储键：刷新后按上次的展开 / 收起出现 */
export const DOCK_OPEN_STORAGE_KEY = 'app:dock-open';

/** 程序坞条自身的层级：必须压过所有弹窗遮罩，遮罩才盖不住它 */
export const DOCK_Z_INDEX = 1010;

/** 恢复出来的窗口的层级：压过页面与既有弹窗（含服务页全屏拖拽 700） */
export const DOCK_WINDOW_Z_INDEX = 1000;

/**
 * 坞窗里再开的二层弹窗（整篇预览内点开的子区块预览）：压过所属坞窗（1000），
 * 仍低于程序坞条（1010）与窗内就近弹层（1020）；二层弹窗自己的 header 弹层走 1020。
 */
export const DOCK_NESTED_MODAL_Z_INDEX = 1001;

/** 弹窗内就近弹层的层级：压过程序坞窗口与程序坞条，又不盖住 tooltip */
export const DOCK_POPOVER_Z_INDEX = 1020;

/**
 * 全局通知的层级：必须压过程序坞窗口（1000）、程序坞条（1010）与窗内就近弹层（1020），
 * 否则程序坞窗口里的截图成功这类提示会被窗口盖住；二次确认（1040）仍要压过通知。
 */
export const NOTIFICATION_Z_INDEX = 1030;

/** 飞入 / 飞出过程中那一层克隆的层级：比程序坞还高，落点才看得见 */
export const DOCK_FLY_Z_INDEX = 1150;

/**
 * 程序坞最多留几条：上限是「程序坞承载 + 单次写入体积」的固定边界
 * （每次收起都会把整份条目 JSON 序列化后同步写一遍），不是为了兜配额。
 * 满了就**拒收新条目并提示**，不淘汰已经在坞里的条目；同 id 已收录的只换快照，不受上限影响。
 */
export const MAX_DOCK_ENTRIES = 16;

/** 图标边长（px）：固定不跟设置走 */
export const DOCK_ITEM_SIZE = 36;

/** 坞条盒子的上下内边距（px）：与 `dock-bar/index.scss` 同一个变量注入，量坞条顶边时不用猜 */
export const DOCK_BAR_PADDING_Y = 11;

/** 指针悬停时的最大放大倍数：110% */
export const DOCK_MAGNIFICATION = 1.1;

/** 程序坞与屏幕底边的间距 */
export const DOCK_EDGE_GAP = 10;

/** 坞条盒高：图标 + 上下 padding + 上下各 1px 描边 */
export const DOCK_BAR_HEIGHT = DOCK_ITEM_SIZE + DOCK_BAR_PADDING_Y * 2 + 2;

/** 坞条顶边距屏幕底的距离：弹窗的下沿与坞窗箭头都按它让位 */
export const DOCK_BAR_TOP = DOCK_EDGE_GAP + DOCK_BAR_HEIGHT;

/** 坞窗底下那枚指向图标的箭头：宽、高与箭尖到坞条顶边的距离（px）——小小一枚就够指路 */
export const DOCK_ARROW_WIDTH = 36;

export const DOCK_ARROW_HEIGHT = 14;

export const DOCK_ARROW_GAP = 6;

/** 箭头横坐标离框体左右边角的最小距离：太靠边就只剩半截箭头，看不出尖在哪 */
export const DOCK_ARROW_EDGE_INSET = 20;

/** 收回到图标中心的时长（毫秒）：比展开快一档，收起不拖泥带水 */
export const DOCK_SHRINK_DURATION = 220;

/** 从程序坞移除当前窗口走默认淡出：时长与 FreeModal 的一致 */
export const DOCK_DISMISS_DURATION = 140;

/** 换窗时新窗压住旧窗的那一条（像素）：比预览换块宽一档，压着推的关系才看得出 */
export const DOCK_PUSH_PRESS = 96;

/**
 * 换窗时两块一起走的整段时长（毫秒）：按「这一趟最长的那个行程」定速，
 * 新窗的滑入时长与旧窗的余程都由同一个速度推出来。
 *
 * 不能用「前段固定 + 余程固定」两截时长：两个框体宽度不同时，两截速度会一个
 * 2 px/ms、一个 5 px/ms，旧窗在末段突然被甩出去。等宽时这么算出来仍是
 * 364ms 落定 / 全程 520ms，与原来 360 + 160 的手感一致。
 */
export const DOCK_PUSH_DURATION = 520;

/** 页面弹窗 / 瓦片收进程序坞时，飞行克隆的时长（毫秒） */
export const DOCK_FLY_DURATION = 520;

/**
 * 每类窗口在程序坞里最多留几条：视频这类收进去一定会在停泊表里占一份保活，
 * 所以它的图标格位与保活份数同取系统设置里的「视频缓存上限」（`dockVideoLimit`）；
 * 没登记的类别只受 `MAX_DOCK_ENTRIES` 约束。
 */
const KIND_ENTRY_LIMITS: Partial<
  Record<DockWindowKind, (videoLimit: number) => number>
> = {
  'video-preview': (videoLimit) => videoLimit,
};

/** 这一类窗口在程序坞里的格位上限；`null` 表示只受整坞条数约束 */
export const dockKindEntryLimit = (
  kind: DockWindowKind,
  videoLimit: number,
): number | null => KIND_ENTRY_LIMITS[kind]?.(videoLimit) ?? null;

/**
 * 停泊的窗多久没再点开就释放实例（毫秒）：超过这条只留条目，再打开按快照重取。
 *
 * 留几份不写在这里：视频的图标格位与保活份数都取系统设置里的「程序坞视频上限」
 * （`dockVideoLimit`，默认 1），坞里有几个视频图标就保得住几个，不会出现
 * 「图标在坞里、实例早被挤掉」的冷图标。
 */
export const PARKED_WINDOW_TTL_MS = 10 * 60 * 1000;
