/**
 * 英语列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 时间范围一档下拉 + 指定日期时出现的日历 + 分类一档下拉，
 * 改动即时生效、不用点「应用」。面板本身无状态：条件由页面持有并持久化
 * （见 `hooks/useNotesFilter`），这里只把改动交回去——「刷新页面仍沿用上次的条件」
 * 因此只有一处实现。与预览弹窗里的正文筛选（`NoteFilter`）互不相干：
 * 这一份只决定列表显示哪些笔记。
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
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';

import { ALL_CATEGORIES, NOTES_FILTER_RANGE_CODEC, UNCATEGORIZED_CATEGORY } from '../constants';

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
  /** 分类下拉的数据：第一项是「全部分类」，其余来自记录仓库的分类清单 */
  const categoryData = [
    { label: '全部分类', value: ALL_CATEGORIES },
    ...categories.map((category) => ({
      label: category.label,
      // 空键是「未分类」：状态里的空串另有含义（不按分类筛），这里换成占位值
      value: category.key === '' ? UNCATEGORIZED_CATEGORY : category.key,
    })),
  ];
  /** 当前分类在下拉里的取值：空串（不按分类筛）落回「全部分类」 */
  const categoryValue = categoryKey === '' ? ALL_CATEGORIES : categoryKey;
  /** 有没有条件生效：没有时「重置」置灰，点了也没东西可清 */
  const active =
    range !== 'all' || categoryKey !== '' || keyword.trim() !== '';

  return (
    <Stack gap={0}>
      <FreePanelBody padBottom={false}>
        <Stack gap="sm">
          <FreeSearchInput
            ariaLabel="关键词"
            autoFocus
            clearLabel="清空关键词"
            label="关键词"
            onChange={onKeywordChange}
            placeholder="文件名、知识点里搜"
            styles={PANEL_FIELD_STYLES}
            value={keyword}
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

          <FreeSelectField
            data={categoryData}
            label="分类"
            onChange={(value) =>
              onCategoryChange(value === ALL_CATEGORIES ? '' : value)
            }
            value={categoryValue}
          />
        </Stack>
      </FreePanelBody>

      <FreePanelFooter disabled={!active} onReset={onReset} />
    </Stack>
  );
};

export default NotesFilter;
