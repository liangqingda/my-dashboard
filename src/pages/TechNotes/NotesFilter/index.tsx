/**
 * 技术列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 时间范围一档下拉 + 指定日期时出现的日历 + 分类复选清单
 * （顶层分类平铺，声明了分组的收成父组三态行 + 缩进子项，组织见
 * `utils/filter-categories`），改动即时生效、不用点「应用」。面板本身无状态：
 * 条件由页面持有并持久化（见 `hooks/useNotesFilter`），这里只把改动交回去——
 * 「刷新页面仍沿用上次的条件」因此只有一处实现。
 *
 * 关键词框挂 `autoFocus`：弹层一打开就能直接打字；时间范围下拉与底部收尾都走公共的
 * `FreeSelectField` / `FreePanelFooter`，这一页只定「筛什么」。日历用
 * `@mantine/dates` 的 `DatePicker`（内联渲染、不带自己的弹层）：
 * 面板本身就是一个弹层，里面再套一层 Portal 会被判成「点在外面」而把面板收掉。
 */

import { Fragment, useCallback, useMemo, useState } from 'react';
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

import type { NotesTimeRange } from '../types';
import { buildFilterEntries, type FilterCategoryEntry } from '../utils/filter-categories';

import { RANGE_SELECT_DATA } from './constants';
import type { NotesFilterProps } from './types';

import styles from './index.scss';

/** 「全部分类」行的文案：未勾任何分类时就是不按分类筛 */
const ALL_CATEGORIES_LABEL = '全部分类';

const NotesFilter = ({
  categories,
  categoryKeys,
  date,
  groups,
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
  /** 内容区是否还没滚到底：没到底时底栏的实线上边框换成向上软影 */
  const canScrollDown = useScrollEdge(bodyElement);
  const selected = new Set(categoryKeys);
  /** 清单里哪些分类被勾了：勾满 = 全选，勾一部分 = 半选，一个没勾 = 未选 */
  const allSelected = categories.length > 0 && categories.every(({ key }) => selected.has(key));
  const partiallySelected = categoryKeys.length > 0 && !allSelected;
  /** 有没有条件生效：没有时「重置」置灰，点了也没东西可清 */
  const active =
    range !== 'all' || categoryKeys.length > 0 || keyword.trim() !== '';

  /** 分类清单的渲染序列：顶层分类平铺，声明了分组的收成父组 + 子项 */
  const entries = useMemo(
    () => buildFilterEntries(categories, groups),
    [categories, groups],
  );

  /** 勾 / 取消某一类：已在清单里就摘掉，不在就补上 */
  const pickCategory = (key: string) => {
    onCategoryKeysChange(
      selected.has(key)
        ? categoryKeys.filter((item) => item !== key)
        : [...categoryKeys, key],
    );
  };

  /** 点父组：组内全勾就整组清空，否则把组内子项全部勾上 */
  const pickGroup = (entry: Extract<FilterCategoryEntry, { kind: 'group' }>) => {
    const childKeys = entry.children.map((child) => child.key);
    const allChecked = childKeys.every((key) => selected.has(key));

    onCategoryKeysChange(
      allChecked
        ? categoryKeys.filter((key) => !childKeys.includes(key))
        : [...new Set([...categoryKeys, ...childKeys])],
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
              placeholder="标题、结论、分类、标签里搜"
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

              {entries.map((entry) => {
                if (entry.kind === 'group') {
                  const childKeys = entry.children.map((child) => child.key);
                  const checkedCount = childKeys.filter((key) =>
                    selected.has(key),
                  ).length;
                  const groupChecked =
                    checkedCount > 0 && checkedCount === childKeys.length;
                  const groupIndeterminate =
                    checkedCount > 0 && checkedCount < childKeys.length;

                  return (
                    <Fragment key={entry.group.key}>
                      {/* 父组行：三态复选，点整行 = 整组全勾 / 全清 */}
                      <UnstyledButton
                        className={styles.groupRow}
                        onClick={() => pickGroup(entry)}
                      >
                        <Group gap="xs" wrap="nowrap">
                          <FreeChoice
                            checked={groupChecked}
                            control="checkbox"
                            indeterminate={groupIndeterminate}
                            readOnly
                          />
                          <span>{entry.group.name}</span>
                        </Group>
                      </UnstyledButton>
                      {entry.children.map((child) => (
                        <UnstyledButton
                          className={styles.childRow}
                          key={child.key}
                          onClick={() => pickCategory(child.key)}
                        >
                          <Group gap="xs" wrap="nowrap">
                            <FreeChoice
                              checked={selected.has(child.key)}
                              control="checkbox"
                              readOnly
                            />
                            <span>{child.name}</span>
                          </Group>
                        </UnstyledButton>
                      ))}
                    </Fragment>
                  );
                }

                return (
                  <UnstyledButton
                    className={styles.row}
                    key={entry.category.key}
                    onClick={() => pickCategory(entry.category.key)}
                  >
                    <Group gap="xs" wrap="nowrap">
                      <FreeChoice
                        checked={selected.has(entry.category.key)}
                        control="checkbox"
                        readOnly
                      />
                      <span>{entry.category.name}</span>
                    </Group>
                  </UnstyledButton>
                );
              })}
            </Stack>
          </Stack>
        </FreePanelBody>
      </Stack>

      {/* 底部重置：固定在面板底部，不随内容滚动；没滚到底时实线上边框换成本组件的向上软影 */}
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
