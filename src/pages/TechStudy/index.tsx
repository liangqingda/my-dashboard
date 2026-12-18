import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Stack, Text } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { onPageRefresh } from '@/utils/page-refresh';

import {
  DEFAULT_STUDY_SORT,
  FILTER_PANEL_MAX_HEIGHT,
  FILTER_PANEL_WIDTH,
  STUDY_SORT_DEFAULTS,
} from './constants';
import NotePreviewModal from './NotePreviewModal';
import StudyFilter from './StudyFilter';
import StudyTable from './StudyTable';
import { useActiveStudy } from './hooks/useActiveStudy';
import { useStudyNotes } from './hooks/useStudyNotes';
import { matchesKeyword, sortRecords } from './utils/study';

import styles from './index.scss';

/**
 * 技术笔记页：展示 learn-tech 的 `study/`（概念、机制、演示、练习）。
 *
 * 与「技术方案」页（`/tech/notes`）分工：那边读记录仓库导出的方案索引、可以在预览里归档；
 * 这边按目录现扫，只读，不提供编辑与删除——学习笔记的写入归记录仓库的 `study-notes` skill。
 * 分类就是 `study/` 的一级目录，筛选面板的清单由接口下发，页面不写死。
 */
const TechStudy = () => {
  const { categories, records, loading, error, refresh, reload } =
    useStudyNotes();

  // 页面标题栏的「刷新当前页面」：重新扫一次目录
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键：默认全选，取消全部等于一篇都不看（与方案页筛选同一口径） */
  const [categoryKeys, setCategoryKeys] = useState<string[]>([]);
  /** 关键词：标题与路径里匹配，敲一个字符就即时生效 */
  const [keyword, setKeyword] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const allKeys = useMemo(
    () => categories.map((category) => category.key),
    [categories],
  );
  /** 清单首次到达时全选一次；之后只摘掉已经不存在的分类，不再覆盖用户的选择 */
  const initialized = useRef(false);

  useEffect(() => {
    if (allKeys.length === 0) {
      return;
    }

    if (!initialized.current) {
      initialized.current = true;
      setCategoryKeys(allKeys);

      return;
    }

    setCategoryKeys((current) => current.filter((key) => allKeys.includes(key)));
  }, [allKeys]);

  /** 表格排序：默认更新时间新的在前；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_STUDY_SORT, STUDY_SORT_DEFAULTS);

  /** 当前筛选后真正参与展示的记录：表格与预览翻篇都用这一份 */
  const visibleRecords = useMemo(
    () =>
      sortRecords(
        records.filter(
          (record) =>
            categoryKeys.includes(record.category) &&
            matchesKeyword(record, keyword),
        ),
        sort,
      ),
    [categoryKeys, keyword, records, sort],
  );

  const activeNote = useActiveStudy(visibleRecords);

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部 */
  const viewportRef = useRef<HTMLDivElement>(null);

  const resetFilter = useCallback(() => {
    setKeyword('');
    setCategoryKeys(allKeys);
  }, [allKeys]);

  const filterActive = keyword.trim() !== '' || categoryKeys.length < allKeys.length;

  return (
    <>
      <MenuContentLayout
        actions={
          <FilterButton
            active={filterActive}
            label="筛选笔记"
            maxHeight={FILTER_PANEL_MAX_HEIGHT}
            onChange={setFilterOpen}
            opened={filterOpen}
            shortcut="S"
            width={FILTER_PANEL_WIDTH}
          >
            <StudyFilter
              categories={categories}
              categoryKeys={categoryKeys}
              keyword={keyword}
              onCategoryKeysChange={setCategoryKeys}
              onKeywordChange={setKeyword}
              onReset={resetFilter}
            />
          </FilterButton>
        }
        fill
        onToggleFilter={() => setFilterOpen(!filterOpen)}
        title="技术笔记"
      >
        <Stack className={styles.shell} gap="sm">
          {error !== null ? (
            <Alert color="red" title="读取笔记失败">
              <Group gap="sm" justify="space-between" wrap="nowrap">
                <Text size="xs">{error}</Text>
                <Button onClick={refresh} size="xs" variant="light">
                  重试
                </Button>
              </Group>
            </Alert>
          ) : null}

          <StudyTable
            filtered={filterActive}
            loading={loading}
            onOpen={activeNote.open}
            onSort={sortBy}
            records={visibleRecords}
            sort={sort}
            viewportRef={viewportRef}
          />
        </Stack>
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.body}
        loading={activeNote.loading}
        notes={visibleRecords}
        onClose={activeNote.close}
        onNext={activeNote.next}
        onOpen={activeNote.open}
        onPrevious={activeNote.previous}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={activeNote.position}
      />
    </>
  );
};

export default TechStudy;
