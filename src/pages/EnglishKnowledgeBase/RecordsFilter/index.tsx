/**
 * 知识库列表的筛选面板（页面 header 的筛选按钮点开就是这个）。
 *
 * 关键词输入 + 状态分段 + 分类多选清单，点选档位即时生效、关键词回车才提交。面板本身无状态：
 * 条件由页面持有，面板只展示与回传。关键词框挂 `autoFocus`：弹层一打开就能直接打字；
 * 分类清单与底部收尾走公共的 `FreeCheckList` / `FreePanelFooter`，这一页只定「筛什么」。
 */

import { SegmentedControl, Stack } from '@mantine/core';

import { PANEL_FIELD_STYLES } from '@/components/buttons/IconPopoverButton/constants';
import FreeCheckList from '@/components/fields/FreeCheckList';
import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelFooter from '@/components/panels/FreePanelFooter';
import { useSearchDraft } from '@/hooks/useSearchDraft';

import {
  DEFAULT_STATUS_FILTER,
  SEARCH_PLACEHOLDER,
  STATUS_FILTERS,
} from '../constants';

import type { RecordsFilterProps } from './types';

import styles from './index.scss';

/** 「全部分类」行的文案：勾满等于不按分类筛 */
const ALL_CATEGORIES_LABEL = '全部分类';

const RecordsFilter = ({
  categoryEntries,
  categoryKeys,
  keyword,
  onCategoryKeysChange,
  onKeywordChange,
  onReset,
  onStatusChange,
  status,
}: RecordsFilterProps) => {
  /** 关键词先落草稿：打字过程中不筛，回车 / 离开输入框才把条件交上去 */
  const keywordField = useSearchDraft(keyword, onKeywordChange);
  /** 清单全部可勾键：全选行三态与「有没有收窄」都按这一份算 */
  const allCategoryKeys = categoryEntries.map((entry) => entry.key);
  /** 勾满不算条件；勾一部分或一个没勾都让「重置」可点 */
  const categoriesFiltered = isCheckSelectionNarrowed(
    allCategoryKeys,
    categoryKeys,
  );
  const active =
    status !== DEFAULT_STATUS_FILTER ||
    categoriesFiltered ||
    keyword.trim() !== '';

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
              placeholder={SEARCH_PLACEHOLDER}
              styles={PANEL_FIELD_STYLES}
            />

            {/* compact：纵向堆叠里字段不被 flex 拉伸，分段控件贴标题排 */}
            <FreePanelField compact label="状态">
              <SegmentedControl
                data={STATUS_FILTERS}
                fullWidth
                onChange={(value) => onStatusChange(value)}
                size="xs"
                value={status}
              />
            </FreePanelField>

            <FreeCheckList
              allLabel={ALL_CATEGORIES_LABEL}
              entries={categoryEntries}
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

export default RecordsFilter;
