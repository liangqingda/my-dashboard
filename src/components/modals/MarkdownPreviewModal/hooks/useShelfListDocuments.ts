/**
 * 点图标打开的架窗：文件目录与 header 计数读**同一份**架条目格子（`useShelfStepEntries`）——
 * 计数数几条，目录就列几条；点一条切到对应架窗。不满足条件（页面唤起的窗、引用层、认不出格位）
 * 时回退到调用方给的内容列表。
 *
 * 顺带给出列表快捷键（`L`）的开合动作：有可列文档才挂这个键，与目录按钮同一口径。
 */

import { useShelfStepEntries } from '@/components/modals/FreeModal/hooks/useShelfStepEntries';
import type { FreeModalShelf } from '@/components/modals/FreeModal/types';

import type { MarkdownPreviewDocuments } from '../types';

type UseShelfListDocumentsOptions = {
  /** 弹窗外壳持有的置物架描述；普通弹窗为 undefined */
  shelf: FreeModalShelf | undefined;
  /** 内容列表（页面 / 子预览的同篇兄弟笔记），回退时用 */
  documents: MarkdownPreviewDocuments | undefined;
  /** 点图标打开的窗（页面唤起接管的窗不算） */
  shelfWindow: boolean;
  /** 是不是引用层（带返回）：引用层不按架条目排 */
  hasBack: boolean;
  /** 阅读类操作是否可见（编辑态收起）：不可见时不挂列表快捷键 */
  visible: boolean;
  /** 点列表按钮 / 快捷键时的开合动作 */
  onToggleList: () => void;
};

export const useShelfListDocuments = ({
  shelf,
  documents,
  shelfWindow,
  hasBack,
  visible,
  onToggleList,
}: UseShelfListDocumentsOptions): {
  listDocuments: MarkdownPreviewDocuments | undefined;
  toggleListShortcut: (() => void) | undefined;
} => {
  const stepEntries = useShelfStepEntries(shelf);

  const stepDocuments: MarkdownPreviewDocuments | undefined =
    shelfWindow && !hasBack && stepEntries.entries.length > 0
      ? {
          activeId: stepEntries.activeId ?? stepEntries.entries[0].id,
          items: stepEntries.entries.map((entry) => ({ id: entry.id, name: entry.title })),
          onSelect: stepEntries.onSelect,
        }
      : undefined;

  const listDocuments = stepDocuments ?? documents;
  const toggleListShortcut =
    visible && listDocuments?.items.length ? onToggleList : undefined;

  return { listDocuments, toggleListShortcut };
};
