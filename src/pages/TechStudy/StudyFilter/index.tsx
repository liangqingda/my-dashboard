/**
 * 学习笔记列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 只有两档：关键词输入 + 分类复选清单（分类就是 `study/` 的一级目录，由接口下发）。
 * 点选档位即时生效、关键词回车才提交；面板本身无状态——条件由页面持有，这里只把改动交回去。
 * 分类清单默认全选：取消全选等于「一篇都不看」，所以「全部分类」行照公共清单的三态走。
 */

import { useMemo } from 'react';
import { Stack } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeCheckList from '@/components/fields/FreeCheckList';
import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';
import {
  collectCheckKeys,
  isCheckSelectionNarrowed,
} from '@/components/fields/FreeCheckList/utils';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelFooter from '@/components/panels/FreePanelFooter';
import { useSearchDraft } from '@/hooks/useSearchDraft';

import type { StudyFilterProps } from '../types';

import styles from './index.scss';

/** 「全部分类」行的文案：取消全部勾选就是不按分类筛 */
const ALL_CATEGORIES_LABEL = '全部分类';

const StudyFilter = ({
  categories,
  categoryKeys,
  keyword,
  onCategoryKeysChange,
  onKeywordChange,
  onReset,
}: StudyFilterProps) => {
  /** 关键词先落草稿：打字过程中不筛，回车 / 离开输入框才把条件交上去 */
  const keywordField = useSearchDraft(keyword, onKeywordChange);
  /** 清单序列：学习笔记没有父组，一级目录平铺 */
  const entries = useMemo<CheckListEntry<string>[]>(
    () =>
      categories.map((category) => ({
        kind: 'item',
        key: category.key,
        label: `${category.label}（${category.count}）`,
      })),
    [categories],
  );

  /** 勾满不算条件；勾一部分或一个没勾都让「重置」可点 */
  const categoriesFiltered = isCheckSelectionNarrowed(
    collectCheckKeys(entries),
    categoryKeys,
  );
  const active = categoriesFiltered || keyword.trim() !== '';

  return (
    <Stack className={styles.shell} gap={0}>
      <Stack className={styles.scroller} gap={0}>
        <FreePanelBody>
          <Stack gap="sm">
            <FreeSearchInput
              {...keywordField}
              ariaLabel="关键词"
              autoFocus
              clearLabel="清空关键词"
              label="关键词"
              placeholder="标题或路径里搜"
              styles={PANEL_FIELD_STYLES}
            />

            <FreeCheckList
              allLabel={ALL_CATEGORIES_LABEL}
              entries={entries}
              onChange={onCategoryKeysChange}
              selected={categoryKeys}
            />
          </Stack>
        </FreePanelBody>
      </Stack>

      {/* 底部重置固定在面板底部，不随内容滚动 */}
      <FreePanelFooter
        className={styles.footer}
        disabled={!active}
        onReset={onReset}
      />
    </Stack>
  );
};

export default StudyFilter;
