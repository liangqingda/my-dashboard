import { Group, Select, Text } from '@mantine/core';

import FreeSearchInput from '@/components/fields/FreeSearchInput';

import { SEARCH_PLACEHOLDER, SEARCH_WIDTH } from '../constants';

import type { NotesToolbarProps } from './types';

import styles from './index.scss';

/**
 * 笔记列表顶部的筛选行：分类下拉 + 关键词搜索排一行，右侧显示计数。
 * 筛选项归页面持有，这里只负责呈现与冒泡。
 */
const NotesToolbar = ({
  category,
  categoryOptions,
  countText,
  keyword,
  loading,
  onCategoryChange,
  onKeywordChange,
  total,
}: NotesToolbarProps) => (
  <Group className={styles.toolbar} gap="sm" justify="space-between" wrap="wrap">
    <Group gap="sm" wrap="wrap">
      <Select
        allowDeselect={false}
        aria-label="按分类筛选"
        data={categoryOptions}
        onChange={(value) => onCategoryChange(value ?? '')}
        size="xs"
        value={category}
        w={128}
      />
      <FreeSearchInput
        ariaLabel="按关键词搜索笔记"
        onChange={onKeywordChange}
        placeholder={SEARCH_PLACEHOLDER}
        value={keyword}
        width={SEARCH_WIDTH}
      />
    </Group>
    <Text c="dimmed" size="xs">
      {loading && total === 0 ? '读取中…' : countText}
    </Text>
  </Group>
);

export default NotesToolbar;
