import type { ReactNode } from 'react';

import type { ProseFontScale } from '../hooks/useProseFontScale';
import type {
  AnchorLinkBehavior,
  AnchorNavScope,
  DetailsBlockBehavior,
  DetailsNavScope,
  MarkdownPreviewDocuments,
  PreviewPanel,
} from '../types';
import type {
  MarkdownFilterNavigation,
  MarkdownPreviewFilter,
} from '../types/filter';

/** 预览态 header 第一组操作（阅读类）的入参：列表 / 复制 / 文档内交互 / 归档 / 筛选 / 字号 / 刷新 */
export type DocumentActionsProps = {
  /** 文档段末尾的附加操作（如归档）：与列表、复制同属「这一篇」，不并进阅读段；不传就没有 */
  documentTail?: ReactNode;
  /** Markdown 文件列表（打开这篇的那个页面里的这几篇）；不传就没有列表按钮 */
  documents?: MarkdownPreviewDocuments;
  /** 文档的相对路径；不传就没有复制按钮 */
  relativePath?: string;
  /** 正文筛选；不传就没有筛选按钮 */
  filter?: MarkdownPreviewFilter;
  /** 正文字号的用户偏移 */
  fontScale: ProseFontScale;
  /** 同文档锚点的点击行为 */
  anchorBehavior: AnchorLinkBehavior;
  /** 换一种锚点行为（跨篇记住） */
  onAnchorBehaviorChange: (behavior: AnchorLinkBehavior) => void;
  /** 子区域预览的前后切换口径 */
  anchorScope: AnchorNavScope;
  /** 换一种前后切换口径（跨篇记住） */
  onAnchorScopeChange: (scope: AnchorNavScope) => void;
  /** 折叠块里那段内容的点击行为 */
  detailsBehavior: DetailsBlockBehavior;
  /** 换一种折叠块行为（跨篇记住） */
  onDetailsBehaviorChange: (behavior: DetailsBlockBehavior) => void;
  /** 折叠块子预览的前后切换口径 */
  detailsScope: DetailsNavScope;
  /** 换一种折叠块切换口径（跨篇记住） */
  onDetailsScopeChange: (scope: DetailsNavScope) => void;
  /** 文档里有没有同文档锚点 */
  hasAnchorLinks: boolean;
  /** 文档里有没有折叠块 */
  hasDetailBlocks: boolean;
  /** 正文是否还在取 */
  loading: boolean;
  /** 当前打开的 header 弹层 */
  panel: PreviewPanel | null;
  /** 开合 header 弹层 */
  onPanelChange: (panel: PreviewPanel | null) => void;
  /** 关键词命中导航：交给筛选面板挂回车切换 */
  highlightNavigation: MarkdownFilterNavigation | null;
  /** 刷新正文；null 表示不提供 */
  onRefresh: (() => void) | null;
  /** 刷新是否在 loading */
  refreshing: boolean;
};
