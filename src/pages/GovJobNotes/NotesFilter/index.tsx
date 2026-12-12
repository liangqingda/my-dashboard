/**
 * 公考列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 复习状态下拉 + 类型复选 + 分类复选，改动即时生效、不用点「应用」。
 * 两组复选都走公共 `FreeCheckList`：全选行三态、整行热区、分割线都在组件里，
 * 「一个没勾 = 不按这一项筛」由 `emptyMeansAll` 表达。面板本身无状态：
 * 条件由页面持有并持久化（见 `hooks/useNotesFilter`）。
 */

import { useCallback, useState } from 'react';
import { Stack } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeCheckList from '@/components/fields/FreeCheckList';
import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';
import { checkListState } from '@/components/fields/FreeCheckList/utils';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeSelectField from '@/components/fields/FreeSelectField';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';
import { useScrollEdge } from '@/hooks/useScrollEdge';

import { DUE_SELECT_DATA } from '../constants';
import type { GovJobDue, GovJobKind } from '../types';
import { KIND_LABELS } from '../utils/notes';

import type { NotesFilterProps } from './types';

import styles from './index.scss';

const KINDS: readonly GovJobKind[] = ['note', 'error', 'practice'];

/** 类型清单：键就是筛选里存的类型值 */
const KIND_ENTRIES: CheckListEntry<GovJobKind>[] = KINDS.map((kind) => ({
  kind: 'item',
  key: kind,
  label: KIND_LABELS[kind],
}));

const ALL_KINDS_LABEL = '全部类型';
const ALL_CATEGORIES_LABEL = '全部分类';

const NotesFilter = ({
  categories,
  categoryKeys,
  kinds,
  due,
  keyword,
  onCategoryKeysChange,
  onKindsChange,
  onDueChange,
  onKeywordChange,
  onReset,
}: NotesFilterProps) => {
  /** 内容区节点：面板晚一帧挂载，回调 ref 挂上后 setState 触发 effect 重跑判定 */
  const [bodyElement, setBodyElement] = useState<HTMLDivElement | null>(null);
  const attachBody = useCallback((node: HTMLDivElement | null) => {
    setBodyElement(node);
  }, []);
  /** 内容区是否还没滚到底：没到底时底栏的实线上边框换成向上软影 */
  const canScrollDown = useScrollEdge(bodyElement);

  /** 分类清单：分类键 + 名称 + 图标，勾选集合由页面给 */
  const categoryEntries: CheckListEntry<string>[] = categories.map(
    (category) => ({
      kind: 'item',
      key: category.key,
      label: category.name,
      icon: category.icon,
    }),
  );

  /**
   * 两组复选是否真的收窄了结果：一个没勾（= 不限）与勾满（= 全要）都不算条件，
   * 只有勾了一部分才让「重置」可点。
   */
  const kindsFiltered =
    kinds.length > 0 && !checkListState([...KINDS], [...kinds], true).allSelected;
  const categoryKeysAll = categoryEntries.map((entry) => entry.key);
  const categoriesFiltered =
    categoryKeys.length > 0 &&
    !checkListState(categoryKeysAll, categoryKeys, true).allSelected;

  const active =
    keyword.trim() !== '' || kindsFiltered || categoriesFiltered || due !== 'all';

  return (
    <Stack className={styles.shell} gap={0}>
      {/* 滚动区自己是面板的 flex 子项：内容超高时由它收缩并出滚动条 */}
      <Stack className={styles.scroller} gap={0} ref={attachBody}>
        <FreePanelBody>
          <Stack gap="sm">
            <FreeSearchInput
              ariaLabel="关键词"
              autoFocus
              clearLabel="清空关键词"
              label="关键词"
              onChange={onKeywordChange}
              placeholder="标题、摘要、标签、分类里搜"
              styles={PANEL_FIELD_STYLES}
              value={keyword}
            />

            <FreeSelectField
              data={DUE_SELECT_DATA}
              label="下次复习"
              onChange={(value) => onDueChange(value as GovJobDue)}
              value={due}
            />

            {/* 两组之间只留一档间距，不再画第三条线：每条线都要有含义，
                组内的线负责分隔「全部」与子项，组间靠留白区分 */}
            <Stack gap="md">
              <FreeCheckList
                allLabel={ALL_KINDS_LABEL}
                emptyMeansAll
                entries={KIND_ENTRIES}
                onChange={onKindsChange}
                selected={[...kinds]}
              />

              <FreeCheckList
                allLabel={ALL_CATEGORIES_LABEL}
                collapsible
                defaultCollapsed
                emptyMeansAll
                entries={categoryEntries}
                onChange={onCategoryKeysChange}
                selected={categoryKeys}
              />
            </Stack>
          </Stack>
        </FreePanelBody>
      </Stack>

      {/* 底部重置：固定在面板底部，不随内容滚动 */}
      <FreePanelFooter
        className={styles.footer}
        disabled={!active}
        onReset={onReset}
        scrolling={canScrollDown}
      />
    </Stack>
  );
};

export default NotesFilter;
