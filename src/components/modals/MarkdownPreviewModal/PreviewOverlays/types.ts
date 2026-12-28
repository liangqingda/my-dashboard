import type { AnchorBlockNavigationState } from '../hooks/useAnchorBlockNavigation';
import type { DetailsBlockNavigationState } from '../hooks/useDetailsBlockNavigation';
import type { RemoveRequestState } from '../hooks/useRemoveRequest';
import type {
  AnchorNavScope,
  DetailsNavScope,
  MarkdownAnchorBlock,
  MarkdownDetailBlock,
  MarkdownPreviewDocuments,
  MarkdownPreviewRemove,
  MarkdownPreviewSectionFocus,
} from '../types';
import type { MarkdownPreviewFilter } from '../types/filter';

/**
 * 预览上层两层浮窗（删除确认 / 子区域预览）的入参：
 * 状态与动作都由主预览的 hook 交给它，这里不做判断。
 */
export type PreviewOverlaysProps = {
  /** 当前这篇的标题 */
  title: string;
  /** 当前这篇的相对路径：子预览收进坞后，返回整篇时按它找到（或现收）同一篇的整篇条目 */
  relativePath?: string;
  /** 锚点区块子预览的导航状态 */
  anchorBlock: AnchorBlockNavigationState;
  /** 当前这篇的锚点区块（正文里 h1–h4 切出来） */
  anchorBlocks: MarkdownAnchorBlock[];
  /** 锚点区块前后切换的口径 */
  anchorScope: AnchorNavScope;
  /** 折叠块子预览的导航状态 */
  detailBlock: DetailsBlockNavigationState;
  /** 当前这篇的折叠块（`<details>` 里那段内容） */
  detailBlocks: MarkdownDetailBlock[];
  /** 折叠块前后切换的口径 */
  detailsScope: DetailsNavScope;
  /**
   * 子区域预览 header 的聚焦勾选框（如「只看错题」）：两层子预览共用同一份口径，
   * 勾选态各按入口记一套。不传就没有这个勾选框。
   */
  sectionFocus?: MarkdownPreviewSectionFocus;
  /** 页面标识（路由）：两层子预览的阅读偏好按 `<标识>:…` 各记一套 */
  storageScope: string;
  /** 是否允许子区域预览收进程序坞；主预览传 false 时这里一并关掉 */
  dockable: boolean;
  /** 主预览是不是程序坞恢复窗：是则两层子预览抬到二层弹窗档，压过所属坞窗 */
  dockOrigin?: 'page' | 'dock';
  /**
   * 主预览登记进弹窗栈的那条 id：两层子预览据此说明「开在哪扇窗里」，
   * 点主预览的图标时先收这一层，主预览留着。不传（不可收起）时子预览也不登记这层关系。
   */
  nestedIn?: string;
  /** 删除配置：不传就没有删除确认层 */
  remove?: MarkdownPreviewRemove;
  /** 删除确认层的状态 */
  removal: RemoveRequestState;
  /** 正文双链内链：子预览里点 `[[id|原文]]` 同样打开指向的那篇；不传则不挂 */
  onOpenNote?: (target: string) => void;
  /**
   * 主预览的文件列表：两层子预览与主预览共用同一份，叠在主预览之上仍能切到分类内其它篇；
   * 不传则子预览不出现列表按钮。
   */
  documents?: MarkdownPreviewDocuments;
  /**
   * 主预览筛选槽的关键词一半：两层子预览在自己正文上打标 + 命中导航，不接整篇裁剪。
   * 不传则子预览不出筛选按钮。
   */
  keywordFilter?: MarkdownPreviewFilter;
  /**
   * 正文的重新取数动作（主预览的那一份，不先收子预览）：子预览 header 的刷新按钮刷的是
   * 这一段所属的整篇笔记，重取后 `anchorBlocks` / `detailBlocks` 重新解析，这一段按区块 key
   * 找回自己。不传则子预览不出现刷新按钮。
   */
  onRefresh?: (() => Promise<void> | void) | null;
};
