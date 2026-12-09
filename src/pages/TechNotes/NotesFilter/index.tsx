/**
 * 技术列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 时间范围一档下拉 + 指定日期时出现的日历 + 分类一档复选清单，
 * 改动即时生效、不用点「应用」。面板本身无状态：条件由页面持有并持久化
 * （见 `hooks/useNotesFilter`），这里只把改动交回去——「刷新页面仍沿用上次的条件」
 * 因此只有一处实现。
 *
 * 关键词框挂 `autoFocus`：弹层一打开就能直接打字；时间范围下拉与底部收尾都走公共的
 * `FreeSelectField` / `FreePanelFooter`，这一页只定「筛什么」。日历用
 * `@mantine/dates` 的 `DatePicker`（内联渲染、不带自己的弹层）：
 * 面板本身就是一个弹层，里面再套一层 Portal 会被判成「点在外面」而把面板收掉。
 */

import { useCallback, useState } from 'react';
import { Divider, Group, Stack, UnstyledButton } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import dayjs from 'dayjs';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeChoice from '@/components/fields/FreeChoice';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeSelectField from '@/components/fields/FreeSelectField';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';
import { useScrollEdge } from '@/hooks/useScrollEdge';
import { cx } from '@/utils/cx';

import type { NotesTimeRange } from '../types';

import { RANGE_SELECT_DATA } from './constants';
import type { NotesFilterProps } from './types';

import styles from './index.scss';

/** 「全部分类」行的文案：未勾任何分类时就是不按分类筛 */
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
  const selectedDay = dayjs(date);
  /** 内容区节点：面板晚一帧挂载，回调 ref 挂上后 setState 触发 effect 重跑判定 */
  const [bodyElement, setBodyElement] = useState<HTMLDivElement | null>(null);
  const attachBody = useCallback((node: HTMLDivElement | null) => {
    setBodyElement(node);
  }, []);
  /** 内容区是否还没滚到底：没到底时底部收尾行上方压一条边界阴影 */
  const canScrollDown = useScrollEdge(bodyElement);
  const selected = new Set(categoryKeys);
  /** 清单里哪些分类被勾了：勾满 = 全选，勾一部分 = 半选，一个没勾 = 未选 */
  const allSelected = categories.length > 0 && categories.every(({ key }) => selected.has(key));
  const partiallySelected = categoryKeys.length > 0 && !allSelected;
  /** 有没有条件生效：没有时「重置」置灰，点了也没东西可清 */
  const active =
    range !== 'all' || categoryKeys.length > 0 || keyword.trim() !== '';

  /** 勾 / 取消某一类：已在清单里就摘掉，不在就补上 */
  const pickCategory = (key: string) => {
    onCategoryKeysChange(
      selected.has(key)
        ? categoryKeys.filter((item) => item !== key)
        : [...categoryKeys, key],
    );
  };

  /** 点「全部」：已勾满就清成全部分类，没勾满就勾上清单里所有分类 */
  const pickAll = () => {
    onCategoryKeysChange(
      allSelected ? [] : categories.map(({ key }) => key),
    );
  };

  return (
    <Stack className={styles.shell} gap={0}>
      {/* 滚动区自己是面板的 flex 子项：内容超高时由它收缩并出滚动条；
          内容壳在它内部按自然高度排，四向留白（含底部）照常保留 */}
      <Stack className={styles.scroller} gap={0} ref={attachBody}>
        <FreePanelBody>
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

            <Stack gap={2}>
              <UnstyledButton className={styles.row} onClick={pickAll}>
                <Group gap="xs" wrap="nowrap">
                  {/* 标记只是这一行的指示位：热区与文字归整行，所以走裸档（不传 label） */}
                  <FreeChoice
                    checked={allSelected}
                    control="checkbox"
                    indeterminate={partiallySelected}
                    readOnly
                  />
                  <span>{ALL_CATEGORIES_LABEL}</span>
                </Group>
              </UnstyledButton>

              <Divider my={4} size="xs" />

              {categories.map((category) => (
                <UnstyledButton
                  className={styles.row}
                  key={category.key}
                  onClick={() => pickCategory(category.key)}
                >
                  <Group gap="xs" wrap="nowrap">
                    <FreeChoice
                      checked={selected.has(category.key)}
                      control="checkbox"
                      readOnly
                    />
                    <span>{category.name}</span>
                  </Group>
                </UnstyledButton>
              ))}
            </Stack>
          </Stack>
        </FreePanelBody>
      </Stack>

      {/* 底部重置：固定在面板底部，不随内容滚动；没滚到底时上方压一条边界阴影 */}
      <FreePanelFooter
        className={cx(styles.footer, canScrollDown && styles.footerShadow)}
        disabled={!active}
        onReset={onReset}
      />
    </Stack>
  );
};

export default NotesFilter;
