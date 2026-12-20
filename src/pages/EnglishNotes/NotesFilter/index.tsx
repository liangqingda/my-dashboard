/**
 * 英语列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 时间范围一档下拉 + 指定日期时出现的日历 + 分类多选清单
 * （全选行三态、整行热区都归公共 `FreeCheckList`），点选档位即时生效、关键词回车才提交。
 * 面板本身无状态：条件由页面持有并写进地址栏 query（见 `hooks/useNotesFilter`），这里只把改动
 * 交回去——「刷新 / 复制链接回到同一份筛选」因此只有一处实现。与预览弹窗里的正文筛选
 * （`NoteFilter`）互不相干：这一份只决定列表显示哪些笔记。
 *
 * 关键词框挂 `autoFocus`：弹层一打开就能直接打字；时间范围下拉与底部收尾都走公共的
 * `FreeSelectField` / `FreePanelFooter`，这一页只定「筛什么」。日历用
 * `@mantine/dates` 的 `DatePicker`（内联渲染、不带自己的弹层）：
 * 面板本身就是一个弹层，里面再套一层 Portal 会被判成「点在外面」而把面板收掉。
 */

import { useMemo } from 'react';
import { Stack } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import dayjs from 'dayjs';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeCheckList from '@/components/fields/FreeCheckList';
import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';
import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeSelectField from '@/components/fields/FreeSelectField';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';
import { useSearchDraft } from '@/hooks/useSearchDraft';

import { NOTES_FILTER_RANGE_CODEC, UNCATEGORIZED_CATEGORY } from '../constants';

import { RANGE_SELECT_DATA } from './constants';
import type { NotesFilterProps } from './types';

import styles from './index.scss';

/** 「全部分类」行的文案：勾满即不按分类筛 */
const ALL_CATEGORIES_LABEL = '全部分类';

const NotesFilter = ({
  categories,
  categoryKeys,
  date,
  keyword,
  onCategoryKeysChange,
  onDateChange,
  onKeywordChange,
  onRangeChange,
  onReset,
  range,
}: NotesFilterProps) => {
  /** 关键词先落草稿：打字过程中不筛，回车 / 离开输入框才把条件交上去 */
  const keywordField = useSearchDraft(keyword, onKeywordChange);
  const selectedDay = dayjs(date);
  /** 分类清单条目：空键（未分类）在勾选集合里换占位值，真要匹配时再换回空串 */
  const checkEntries = useMemo<CheckListEntry<string>[]>(
    () =>
      categories.map((category) => ({
        kind: 'item',
        key: category.key === '' ? UNCATEGORIZED_CATEGORY : category.key,
        label: category.label,
      })),
    [categories],
  );
  /** 勾满不算条件；勾一部分或一个没勾都让「重置」可点 */
  const allCategoryKeys = checkEntries.map((entry) => entry.key);
  const categoriesFiltered = isCheckSelectionNarrowed(
    allCategoryKeys,
    categoryKeys,
  );
  /** 有没有条件生效：没有时「重置」置灰，点了也没东西可清 */
  const active =
    range !== 'all' || categoriesFiltered || keyword.trim() !== '';

  return (
    <Stack gap={0}>
      <FreePanelBody>
        <Stack gap="sm">
          <FreeSearchInput
            {...keywordField}
            ariaLabel="关键词"
            autoFocus
            clearLabel="清空关键词"
            label="关键词"
            placeholder="路径、记录 ID、文件名、知识点里搜"
            styles={PANEL_FIELD_STYLES}
          />

          <FreeSelectField
            data={RANGE_SELECT_DATA}
            label="时间范围"
            onChange={(value) => onRangeChange(NOTES_FILTER_RANGE_CODEC.decode(value))}
            value={range}
          />

          {/* 选了「指定日期」就把日历摊在下面：点一档就能直接选哪一天，不用再点一次 */}
          {range === 'date' ? (
            <DatePicker
              className={styles.datePicker}
              onChange={(value) => {
                if (value !== null) {
                  onDateChange(value);
                }
              }}
              size="xs"
              value={selectedDay.isValid() ? date : null}
            />
          ) : null}

          {/* 分类多选：全选行三态与整行热区归公共清单；默认全选，全取消会筛成空 */}
          <FreeCheckList
            allLabel={ALL_CATEGORIES_LABEL}
            entries={checkEntries}
            onChange={onCategoryKeysChange}
            selected={categoryKeys}
          />
        </Stack>
      </FreePanelBody>

      <FreePanelFooter disabled={!active} onReset={onReset} />
    </Stack>
  );
};

export default NotesFilter;
