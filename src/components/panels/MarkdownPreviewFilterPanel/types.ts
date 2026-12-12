import type { MarkdownFilterNavigation } from '@/components/modals/MarkdownPreviewModal';

/** 下拉的一个范围档：值由页面定义（如 `all` / 某个小节标题） */
export type MarkdownFilterScopeOption = {
  value: string;
  label: string;
};

/** 预览正文筛选面板的入参：条件由页面持有并持久化，面板只展示与回传 */
export type MarkdownPreviewFilterPanelProps = {
  /** 是否有条件生效：没有时底部「重置」置灰 */
  active: boolean;
  /** 当前关键词 */
  keyword: string;
  /** 关键词匹配导航；无关键词 / 无匹配 / 非预览态时为 null */
  navigation: MarkdownFilterNavigation | null;
  /** 改关键词 */
  onKeywordChange: (keyword: string) => void;
  /** 清空条件 */
  onReset: () => void;
  /** 换范围 */
  onScopeChange: (scope: string) => void;
  /** 关键词输入框的占位文案：各页的文档结构不同，由调用方给 */
  placeholder: string;
  /** 当前范围值 */
  scope: string;
  /** 范围下拉的选项：顺序即展示顺序 */
  scopeData: MarkdownFilterScopeOption[];
  /** 范围字段的标题，默认「筛选范围」 */
  scopeLabel?: string;
};
