/**
 * 固定操作组里的「Markdown 文件列表」入口：把调用方给的 `documents` 接到 `DocumentListMenu`。
 *
 * 列表归固定组（与全屏 / 收架同一组，排在它们左边）——图片预览的图片列表也在那一处，
 * 三类预览的列表入口因此位置一致；开合状态仍由弹窗的 `panel` 持有，这里只转交。
 */

import { SHELF_POPOVER_Z_INDEX } from '@/shelf/constants';

import DocumentListMenu from '../DocumentListMenu';
import type { MarkdownPreviewDocuments, PreviewPanel } from '../types';

type DocumentListEntryProps = {
  /** 当前篇所在文件夹的那几篇；不传或不空就有入口（引用层没有列表，就不画） */
  documents?: MarkdownPreviewDocuments;
  /** 当前开着的 header 弹层 */
  panel: PreviewPanel | null;
  /** 开合 header 弹层 */
  onPanelChange: (panel: PreviewPanel | null) => void;
  /** 按钮名与计数单位，透传给弹层；缺省由 Menu 兜底 */
  label?: string;
  unit?: string;
};

const DocumentListEntry = ({
  documents,
  label,
  onPanelChange,
  panel,
  unit,
}: DocumentListEntryProps) =>
  documents === undefined || documents.items.length === 0 ? null : (
    <DocumentListMenu
      activeId={documents.activeId}
      items={documents.items}
      label={label}
      onChangeOpened={(next) => onPanelChange(next ? 'list' : null)}
      onSelect={documents.onSelect}
      opened={panel === 'list'}
      unit={unit}
      zIndex={SHELF_POPOVER_Z_INDEX}
    />
  );

export default DocumentListEntry;
