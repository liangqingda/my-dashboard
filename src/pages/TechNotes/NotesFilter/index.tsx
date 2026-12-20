/**
 * 技术列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词一档输入 + 时间范围一档下拉 + 指定日期时出现的日历 + 分类复选清单
 * （顶层分类平铺，声明了分组的收成父组三态行 + 缩进子项，组织见
 * `utils/filter-categories`），点选档位即时生效、关键词回车才提交。面板本身无状态：
 * 条件由页面持有并写进地址栏 query（见 `hooks/useNotesFilter`），这里只把改动交回去——
 * 「刷新 / 复制链接回到同一份筛选」因此只有一处实现。
 *
 * 关键词框挂 `autoFocus`：弹层一打开就能直接打字；时间范围下拉与底部收尾都走公共的
 * `FreeSelectField` / `FreePanelFooter`，这一页只定「筛什么」。日历用
 * `@mantine/dates` 的 `DatePicker`（内联渲染、不带自己的弹层）：
 * 面板本身就是一个弹层，里面再套一层 Portal 会被判成「点在外面」而把面板收掉。
 */

import { useCallback, useMemo, useState } from 'react';
import { Stack } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import dayjs from 'dayjs';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeCheckList from '@/components/fields/FreeCheckList';
import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';
import {
  collectCheckKeys,
  isCheckSelectionNarrowed,
} from '@/components/fields/FreeCheckList/utils';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreeSelectField from '@/components/fields/FreeSelectField';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';
import { useScrollEdge } from '@/hooks/useScrollEdge';
import { useSearchDraft } from '@/hooks/useSearchDraft';

import type { NotesTimeRange } from '../types';
import { buildFilterEntries } from '../utils/filter-categories';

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
  /** 关键词先落草稿：打字过程中不筛，回车 / 离开输入框才把条件交上去 */
  const keywordField = useSearchDraft(keyword, onKeywordChange);
  const selectedDay = dayjs(date);
  /** 内容区节点：面板晚一帧挂载，回调 ref 挂上后 setState 触发 effect 重跑判定 */
  const [bodyElement, setBodyElement] = useState<HTMLDivElement | null>(null);
  const attachBody = useCallback((node: HTMLDivElement | null) => {
    setBodyElement(node);
  }, []);
  /** 内容区是否还没滚到底：没到底时底栏的实线上边框换成向上软影 */
  const canScrollDown = useScrollEdge(bodyElement);

  /** 分类清单的渲染序列：顶层分类平铺，声明了分组的收成父组 + 子项 */
  const entries = useMemo(
    () => buildFilterEntries(categories, groups),
    [categories, groups],
  );

  /** 交给公共清单的选项序列：与上面的渲染序列同序，只是换成清单的条目形态 */
  const checkEntries = useMemo<CheckListEntry<string>[]>(
    () =>
      entries.map((entry) =>
        entry.kind === 'group'
          ? {
              kind: 'group',
              key: entry.group.key,
              label: entry.group.name,
              icon: entry.group.icon,
              items: entry.children.map((child) => ({
                kind: 'item',
                key: child.key,
                label: child.name,
                icon: child.icon,
              })),
            }
          : {
              kind: 'item',
              key: entry.category.key,
              label: entry.category.name,
              icon: entry.category.icon,
            },
      ),
    [entries],
  );

  /** 勾满不算条件；勾一部分或一个没勾都让「重置」可点 */
  const allCategoryKeys = useMemo(
    () => collectCheckKeys(checkEntries),
    [checkEntries],
  );
  const categoriesFiltered = isCheckSelectionNarrowed(
    allCategoryKeys,
    categoryKeys,
  );
  const active =
    range !== 'all' || categoriesFiltered || keyword.trim() !== '';

  return (
    <Stack className={styles.shell} gap={0}>
      {/* 滚动区自己是面板的 flex 子项：内容超高时由它收缩并出滚动条；
          内容壳在它内部按自然高度排，四向留白（含底部）照常保留 */}
      <Stack className={styles.scroller} gap={0} ref={attachBody}>
        <FreePanelBody>
          <Stack gap="sm">
            <FreeSearchInput
              {...keywordField}
              ariaLabel="关键词"
              autoFocus
              clearLabel="清空关键词"
              label="关键词"
              placeholder="记录 ID、路径、标题、结论、分类、标签里搜"
              styles={PANEL_FIELD_STYLES}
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

            {/* 分类多选：全选行三态、父组三态与缩进都归公共清单；默认全选，全取消会筛成空 */}
            <FreeCheckList
              allLabel={ALL_CATEGORIES_LABEL}
              entries={checkEntries}
              onChange={onCategoryKeysChange}
              selected={categoryKeys}
            />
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
