/**
 * Markdown 预览弹窗的常量：提示时长、无编辑器提示与阅读偏好字段。
 * 渲染插件表不在这里——正文渲染走 `FreeMarkdown`，那份栈由它自己锁。
 */

import { scopedStorageKey } from '@/utils/page-storage';

import type {
  AnchorLinkBehavior,
  AnchorNavScope,
  DetailsBlockBehavior,
  DetailsNavScope,
  SectionPreviewVariant,
} from './types';

/** 「已保存」提示停留时长（毫秒） */
export const SAVED_HINT_DURATION = 3000;

/**
 * 偏好命名空间的拼法：`<页面标识>:<组件>`。页面标识由调用方给（路由，如 `english-review-notes`，
 * 见 `@/utils/page-storage`），所以同一个预览弹窗挂在不同页面时各记各的偏好。
 *
 * 主预览这一套里存正文字号偏移、目录收起状态、文档内交互三项，都是「怎么看」的偏好，
 * 换篇、关掉重开、刷新页面后都保持上次的样子。**全屏不在这里记**（见 `FreeModal` 的
 * `useModalFullscreen`）：每次打开按全站「打开即全屏」重新定尺寸。
 */
export const mainPreviewStorageKey = (scope: string): string =>
  scopedStorageKey(scope, 'markdown-preview');

/**
 * 子区域预览的命名空间：锚点预览与折叠块预览各一套，都在同一个页面标识下
 * （`<标识>:anchor-section-preview` / `<标识>:details-section-preview`）。
 * 两层叠在主预览上，各自的字号 / 目录收起 / 聚焦勾选互不影响，也不会改到底下那篇；
 * 全屏不记，每次打开都固定从普通尺寸开始。
 */
export const sectionPreviewStorageKey = (
  scope: string,
  variant: SectionPreviewVariant,
): string =>
  scopedStorageKey(
    scope,
    variant === 'anchor' ? 'anchor-section-preview' : 'details-section-preview',
  );

/**
 * 区块预览阅读位置的记忆域：同一篇的各区块共用一个前缀，具体位置再拼区块 key。
 *
 * 只标识「哪一篇」——页面标识 + 笔记名，与收坞快照的口径一致：页面弹窗和程序坞恢复窗
 * 拼出来的是同一个串，所以借同一份位置；存在 localStorage，跨刷新沿用（一天没更新即失效）。
 */
export const sectionReadMemoryScope = (
  storageScope: string,
  noteTitle: string,
): string => `markdown-section:${storageScope}:${noteTitle}`;

/**
 * 正文字号偏移在偏好对象里的字段名：存的只是「比各模式默认字号再大 / 小多少 px」这一段，
 * 全屏自带的那 2px 由 CSS 负责（见 index.scss 的 `--prose-grow`），两者互不覆盖。
 */
export const PROSE_FONT_FIELD = 'proseFontOffset';

/** 正文字号微调的步长（px）：点一下加减一档 */
export const PROSE_FONT_STEP = 1;

/** 微调下限（px）：最多比默认字号小 2px */
export const PROSE_FONT_MIN = -2;

/** 微调上限（px）：最多比默认字号大 6px */
export const PROSE_FONT_MAX = 6;

/** 没有定制编辑器时的提示：告诉用户可以去定制，而不是不给入口 */
export const NO_EDITOR_MESSAGE =
  '这类 Markdown 还没有定制编辑器。用 personalize-edit-markdown skill 可以为它写一套编辑逻辑。';

/** 「编辑中不能关闭」提示的固定 id：连按 Esc 只会刷新同一条，不叠一屏 */
export const CLOSE_BLOCKED_NOTIFICATION_ID = 'markdown-preview-close-blocked';

/** 刷新成功提示的固定 id：连按不叠一屏 */
export const REFRESH_SUCCESS_NOTICE_ID = 'markdown-preview-refresh-success';

/** 刷新成功提示停留时长（毫秒）：与页面刷新的「已刷新」同一档 */
export const REFRESH_NOTICE_DURATION = 3000;

/** 编辑态想关弹窗时的提示：说清出口在哪，而不是让按键像坏了一样没反应 */
export const CLOSE_BLOCKED_EDITING_MESSAGE =
'先点 header 的返回箭头退出编辑，关闭按钮就回来了。';

/** 草稿预览态想关弹窗时的提示：这时返回箭头是「回到编辑」，不是退出编辑 */
export const CLOSE_BLOCKED_PREVIEWING_MESSAGE =
'现在是草稿预览：先点「返回编辑」回到编辑器，再退出编辑才能关闭。';

/** 文档内参与标题目录的标题层级 */
export const HEADING_SELECTOR = 'h1, h2, h3, h4';

/** 判定「已滚到某个标题」的参考线：正文区顶边往下 16px 内的标题算作当前小节 */
export const ACTIVE_HEADING_OFFSET = 16;

/**
 * 同文档锚点的点击行为在偏好对象里的字段名：属于「怎么看锚点」的阅读偏好，
 * 换篇、关掉重开、刷新页面后都保持上次的样子。
 */
export const ANCHOR_LINK_FIELD = 'anchorLink';

/** 子区域预览前后切换口径的字段名 */
export const ANCHOR_NAV_SCOPE_FIELD = 'anchorNavScope';

/** 可选的两种切换口径：全文所有锚点 / 只同一处目录里的锚点 */
export const ANCHOR_NAV_SCOPES: readonly AnchorNavScope[] = ['all', 'section'];

/** 默认切换口径：按锚点顺序切换全文所有区块（等于旧行为） */
export const DEFAULT_ANCHOR_NAV_SCOPE: AnchorNavScope = 'all';

/** 可选的两档行为：跳过去 / 弹窗打开那一块 */
export const ANCHOR_LINK_BEHAVIORS: readonly AnchorLinkBehavior[] = [
  'jump',
  'modal',
];

/** 默认沿用原有行为：在当前正文里跳过去 */
export const DEFAULT_ANCHOR_LINK_BEHAVIOR: AnchorLinkBehavior = 'jump';

/**
 * 折叠块（`<details>`）里那段内容的点击行为在偏好对象里的字段名：与锚点一样是
 * 「怎么看文档里的东西」的阅读偏好，换篇、关掉重开、刷新页面后都保持上次的样子。
 */
export const DETAILS_BLOCK_FIELD = 'detailsBlock';

/** 可选的两档折叠块行为：原地展开 / 弹窗预览 */
export const DETAILS_BLOCK_BEHAVIORS: readonly DetailsBlockBehavior[] = [
  'expand',
  'modal',
];

/** 默认沿用原有行为：点了就在正文里展开 */
export const DEFAULT_DETAILS_BLOCK_BEHAVIOR: DetailsBlockBehavior = 'expand';

/**
 * 折叠块子预览的前后切换口径在偏好对象里的字段名：与锚点那份并列，
 * 都是「怎么看文档里的东西」的阅读偏好。
 */
export const DETAILS_NAV_SCOPE_FIELD = 'detailsNavScope';

/** 可选的三种折叠块切换口径：全文所有折叠块 / 全文同类折叠块 / 同一小节 */
export const DETAILS_NAV_SCOPES: readonly DetailsNavScope[] = [
  'all',
  'kind',
  'section',
];

/** 默认只切同一小节：范围最可控，读原文时不会跳到别的标题下 */
export const DEFAULT_DETAILS_NAV_SCOPE: DetailsNavScope = 'section';

/**
 * 子区域预览「聚焦勾选框」（只看某类内容）的勾选态在偏好对象里的字段名：
 * 与字号 / 目录收起并列的阅读偏好，按入口（锚点 / 折叠块）各记一套，
 * 换块、关掉重开、刷新页面后都保持上次的样子。裁剪口径不在这里，归调用方的 `sectionFocus`。
 */
export const SECTION_FOCUS_FIELD = 'sectionFocus';

/**
 * 阅读位置记忆的容量：最多同时记这么多篇（存在 localStorage，超了丢最久没更新的那篇）。
 * 一篇只占一个数字，容量按「正常打开过的篇数」给，不跟程序坞条目上限绑在一起。
 */
export const SCROLL_MEMORY_MAX_ENTRIES = 64;

/** 阅读位置记忆的有效期：一天没再更新过就作废删掉，免得不再打开的笔记一直留一条记录 */
export const SCROLL_MEMORY_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * 离顶部这么近不算「读到一半」：下次打开仍从顶部开始。
 * 否则每次重开都停在开头几行，看起来像「滚回顶部没生效」。
 */
export const SCROLL_MEMORY_MIN_TOP = 24;
