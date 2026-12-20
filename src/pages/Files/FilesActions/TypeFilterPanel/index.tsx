/**
 * 筛选弹层面板：顶部关键词按名称模糊搜索，下方是「全部 + 分类」多选清单。
 * 分类勾选即时生效；关键词先落草稿，回车或离开输入框才提交（`useSearchDraft`）。
 * 多选走公共 `FreeCheckList`（全部 / 半选 / 未选三态、整行热区、分割线都在组件里）。
 * 底部重置把分类退回全选并清空关键词。
 */

import { Stack } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeCheckList from '@/components/fields/FreeCheckList';
import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import { useSearchDraft } from '@/hooks/useSearchDraft';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';

import {
  FILE_CATEGORY_LABELS,
  FILE_CATEGORY_VALUES,
  TYPE_FILTER_ALL_LABEL,
} from '../../constants';
import type { FileCategory } from '../../types';
import { isTypeFilterAllSelected } from '../../utils/files';

import type { TypeFilterPanelProps } from './types';

/** 多选清单的选项：键与文案都来自文件分类常量 */
const TYPE_ENTRIES: CheckListEntry<FileCategory>[] = FILE_CATEGORY_VALUES.map(
  (value) => ({
    kind: 'item',
    key: value,
    label: FILE_CATEGORY_LABELS[value],
  }),
);

const TypeFilterPanel = ({
  selected,
  keyword,
  onChange,
  onKeywordChange,
  onReset,
}: TypeFilterPanelProps) => {
  /** 关键词先落草稿：打字过程中不筛，回车 / 离开输入框才把条件交上去 */
  const keywordField = useSearchDraft(keyword, onKeywordChange);
  /** 有没有条件生效：没全选或有关键词时「重置」可点 */
  const filterActive =
    !isTypeFilterAllSelected(selected) || keyword.trim() !== '';

  return (
    <Stack gap={0}>
      <FreePanelBody>
        <Stack gap="sm">
          <FreeSearchInput
            {...keywordField}
            ariaLabel="按文件名搜索"
            autoFocus
            clearLabel="清空关键词"
            label="关键词"
            placeholder="按文件名搜"
            styles={PANEL_FIELD_STYLES}
          />

          <FreeCheckList
            allLabel={TYPE_FILTER_ALL_LABEL}
            entries={TYPE_ENTRIES}
            onChange={onChange}
            selected={selected}
          />
        </Stack>
      </FreePanelBody>

      <FreePanelFooter disabled={!filterActive} onReset={onReset} />
    </Stack>
  );
};

export default TypeFilterPanel;
