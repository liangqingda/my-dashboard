/**
 * 筛选弹层面板：顶部关键词按名称模糊搜索，下方是「全部 + 分类」列表，改动即时生效。
 * 多选走公共 `FreeCheckList`（全部 / 半选 / 未选三态、整行热区、分割线都在组件里）；
 * 单选仍在这里铺单选框，一次只能有一类。底部重置把分类退回全选并清空关键词。
 */

import { Divider, Group, Stack, UnstyledButton } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeCheckList from '@/components/fields/FreeCheckList';
import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';
import FreeChoice from '@/components/fields/FreeChoice';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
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

import styles from './index.scss';

/** 多选清单的选项：键与文案都来自文件分类常量 */
const TYPE_ENTRIES: CheckListEntry<FileCategory>[] = FILE_CATEGORY_VALUES.map(
  (value) => ({
    kind: 'item',
    key: value,
    label: FILE_CATEGORY_LABELS[value],
  }),
);

/** 单选时某一类是否被选中：只有恰好一类且就是它 */
const isSingleChoice = (selected: FileCategory[], value: FileCategory): boolean =>
  selected.length === 1 && selected[0] === value;

const TypeFilterPanel = ({
  mode,
  selected,
  keyword,
  onChange,
  onKeywordChange,
  onReset,
}: TypeFilterPanelProps) => {
  /** 有没有条件生效：没全选或有关键词时「重置」可点 */
  const filterActive =
    !isTypeFilterAllSelected(selected) || keyword.trim() !== '';

  return (
    <Stack gap={0}>
      <FreePanelBody>
        <Stack gap="sm">
          <FreeSearchInput
            ariaLabel="按文件名搜索"
            autoFocus
            clearLabel="清空关键词"
            label="关键词"
            onChange={onKeywordChange}
            placeholder="按文件名搜"
            styles={PANEL_FIELD_STYLES}
            value={keyword}
          />

          {mode === 'multi' ? (
            <FreeCheckList
              allLabel={TYPE_FILTER_ALL_LABEL}
              entries={TYPE_ENTRIES}
              onChange={onChange}
              selected={selected}
            />
          ) : (
            <Stack gap={2}>
              <UnstyledButton
                className={styles.row}
                onClick={() => onChange([...FILE_CATEGORY_VALUES])}
              >
                <Group gap="xs" wrap="nowrap">
                  {/* 标记只是这一行的指示位：热区与文字归整行，所以走裸档（不传 label） */}
                  <FreeChoice
                    checked={isTypeFilterAllSelected(selected)}
                    control="radio"
                    readOnly
                  />
                  <span>{TYPE_FILTER_ALL_LABEL}</span>
                </Group>
              </UnstyledButton>

              <Divider my={4} size="xs" />

              {FILE_CATEGORY_VALUES.map((value) => (
                <UnstyledButton
                  className={styles.row}
                  key={value}
                  onClick={() => onChange([value])}
                >
                  <Group gap="xs" wrap="nowrap">
                    <FreeChoice
                      checked={isSingleChoice(selected, value)}
                      control="radio"
                      readOnly
                    />
                    <span>{FILE_CATEGORY_LABELS[value]}</span>
                  </Group>
                </UnstyledButton>
              ))}
            </Stack>
          )}
        </Stack>
      </FreePanelBody>

      <FreePanelFooter disabled={!filterActive} onReset={onReset} />
    </Stack>
  );
};

export default TypeFilterPanel;
