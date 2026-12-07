/**
 * 技术列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 时间范围一档下拉 + 指定日期时出现的日历 + 分类一档下拉，
 * 改动即时生效、不用点「应用」。面板本身无状态：条件由页面持有并持久化
 * （见 `hooks/useNotesFilter`），这里只把改动交回去——「刷新页面仍沿用上次的条件」
 * 因此只有一处实现。
 *
 * 关键词框挂 `autoFocus`：弹层一打开就能直接打字；两个下拉与底部收尾都走公共的
 * `FreeSelectField` / `FreePanelFooter`，这一页只定「筛什么」。日历用
 * `@mantine/dates` 的 `DatePicker`（内联渲染、不带自己的弹层）：
 * 面板本身就是一个弹层，里面再套一层 Portal 会被判成「点在外面」而把面板收掉。
 */

import { Stack } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import dayjs from 'dayjs';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeSelectField from '@/components/fields/FreeSelectField';
import FreePanelFooter from '@/components/panels/FreePanelFooter';

import type { NotesTimeRange } from '../types';

import { RANGE_SELECT_DATA } from './constants';
import type { NotesFilterProps } from './types';

import styles from './index.scss';

const NotesFilter = ({
  categoryKey,
  categories,
  date,
  keyword,
  onCategoryChange,
  onDateChange,
  onKeywordChange,
  onRangeChange,
  onReset,
  range,
}: NotesFilterProps) => {
  const selectedDay = dayjs(date);
  /** 分类下拉的数据：第一项是「全部分类」（空键 = 不按分类筛），其余来自索引的分类清单 */
  const categoryData = [
    { label: '全部分类', value: '' },
    ...categories.map((category) => ({
      label: category.name,
      value: category.key,
    })),
  ];
  /** 有没有条件生效：没有时「重置」置灰，点了也没东西可清 */
  const active =
    range !== 'all' || categoryKey !== '' || keyword.trim() !== '';

  return (
    <Stack gap="sm">
      <FreeSearchInput
        ariaLabel="关键词"
        autoFocus
        clearLabel="清空关键词"
        label="关键词"
        onChange={onKeywordChange}
        placeholder="标题、结论、分类、项目、标签里搜"
        styles={PANEL_FIELD_STYLES}
        value={keyword}
      />

      <FreeSelectField
        data={RANGE_SELECT_DATA}
        label="时间范围"
        onChange={(value) => onRangeChange(value as NotesTimeRange)}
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

      <FreeSelectField
        data={categoryData}
        label="分类"
        onChange={(value) => onCategoryChange(value)}
        value={categoryKey}
      />

      {/* 底部一句边界说明 + 重置：让「只筛列表」这件事当场可见 */}
      <FreePanelFooter
        disabled={!active}
        hint="只影响列表，不动笔记"
        onReset={onReset}
      />
    </Stack>
  );
};

export default NotesFilter;
