import { useEffect, useMemo, useState } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconLayoutGrid, IconLayoutList } from '@tabler/icons-react';

import FilterButton from '@/components/buttons/FilterButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { cx } from '@/utils/cx';
import { onPageRefresh } from '@/utils/page-refresh';

import NotePreviewModal from './NotePreviewModal';
import NotesBoard from './NotesBoard';
import NotesFilter from './NotesFilter';
import NotesTable from './NotesTable';
import { DEFAULT_SORT, SORT_DEFAULTS, VIEW_MODE_STORAGE_KEY } from './constants';
import { useActiveNote } from './hooks/useActiveNote';
import { useGovJobNotes } from './hooks/useGovJobNotes';
import { useNotesFilter } from './hooks/useNotesFilter';
import {
  buildCategoryMaps,
  buildColumns,
  buildRows,
  countDue,
  sortItems,
} from './utils/notes';

import styles from './index.scss';

/**
 * 公考页：把 learn-gov-job 的知识点笔记、错题与练习记录放在同一页看。
 *
 * 看板按科目分列、表格平铺，两者共用同一份筛选与排序；预览只读——
 * 正文、复习排期与掌握状态都由数据仓库自己的脚本写，这一页不提供写入口。
 */
const GovJobNotes = () => {
  const { items, categories, loading, error, refresh, reload } = useGovJobNotes();

  // 页面标题栏的「刷新当前页面」：重新读取快照
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 标题 / 图标 / 列顺序 */
  const maps = useMemo(() => buildCategoryMaps(categories), [categories]);

  /** 列表筛选条件（关键词 + 分类 + 类型 + 复习状态）：条件持久化在 hook 里 */
  const notesFilter = useNotesFilter(maps);
  const [notesFilterOpen, setNotesFilterOpen] = useState(false);

  /** 展示形式：看板 / 表格，偏好记在 localStorage */
  const viewMode = useNotesViewMode(VIEW_MODE_STORAGE_KEY);
  /** 表格排序：默认更新时间倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_SORT, SORT_DEFAULTS);

  /** 筛选动作本身是稳定的：把它单独取出来，避免整个筛选对象变化就重排一遍 */
  const applyFilter = notesFilter.apply;

  /** 当前筛选后真正参与展示的条目：按表头排序，看板、表格与翻篇都用这一份 */
  const visibleItems = useMemo(
    () => sortItems(applyFilter(items), sort, maps),
    [applyFilter, items, maps, sort],
  );

  /** 看板只留选中分类的那几列；没选分类就是全部列 */
  const boardCategories = useMemo(() => {
    if (notesFilter.categoryKeys.length === 0) {
      return categories;
    }

    const selected = new Set(notesFilter.categoryKeys);

    return categories.filter((category) => selected.has(category.key));
  }, [categories, notesFilter.categoryKeys]);

  const columns = useMemo(
    () => buildColumns(visibleItems, boardCategories),
    [boardCategories, visibleItems],
  );
  const rows = useMemo(() => buildRows(visibleItems, maps), [maps, visibleItems]);

  /** 打开的条目、正文与翻篇 */
  const activeNote = useActiveNote(visibleItems);

  const position =
    activeNote.active === null
      ? undefined
      : {
          index: visibleItems.findIndex(
            (item) => item.name === activeNote.active?.name,
          ) + 1,
          total: visibleItems.length,
        };

  /** 标题栏指标：按全部数据算，不受筛选影响 */
  const stats = useMemo(() => {
    const noteCount = items.filter((item) => item.kind === 'note').length;
    const errorCount = items.filter((item) => item.kind === 'error').length;
    const practiceCount = items.filter((item) => item.kind === 'practice').length;
    const due = countDue(items);

    return [
      { label: '知识点', value: `${noteCount} 篇` },
      { label: '错题', value: `${errorCount} 道` },
      ...(practiceCount > 0
        ? [{ label: '练习记录', value: `${practiceCount} 份` }]
        : []),
      {
        label: '到期',
        tone: due > 0 ? ('danger' as const) : ('normal' as const),
        value: `${due} 条`,
      },
    ];
  }, [items]);

  return (
    <>
      <MenuContentLayout
        actions={
          <>
            {/* 筛选图标按钮：与英语笔记页同一颗，弹层里换成本页的筛选项 */}
            <FilterButton
              active={notesFilter.active}
              label="筛选条目"
              maxHeight="min(72vh, 620px)"
              onChange={setNotesFilterOpen}
              opened={notesFilterOpen}
              shortcut="S"
              width={288}
            >
              <NotesFilter
                categories={categories}
                categoryKeys={notesFilter.categoryKeys}
                due={notesFilter.due}
                keyword={notesFilter.keyword}
                kinds={notesFilter.kinds}
                onCategoryKeysChange={notesFilter.setCategoryKeys}
                onDueChange={notesFilter.setDue}
                onKeywordChange={notesFilter.setKeyword}
                onKindsChange={notesFilter.setKinds}
                onReset={notesFilter.reset}
              />
            </FilterButton>
            <FreeIconAction
              label={viewMode.isBoardView ? '切换为表格形式' : '切换为分列看板'}
              onClick={viewMode.toggle}
            >
              {viewMode.isBoardView ? (
                <IconLayoutGrid size={16} stroke={1.9} />
              ) : (
                <IconLayoutList size={16} stroke={1.9} />
              )}
            </FreeIconAction>
          </>
        }
        fill
        onToggleFilter={() => setNotesFilterOpen(!notesFilterOpen)}
        stats={stats}
        title="公考"
      >
        {error !== null ? (
          <div className={styles.errorBar}>
            <span className={styles.errorText}>{error}</span>
            <UnstyledButton
              className={styles.retry}
              onClick={refresh}
              type="button"
            >
              重新读取
            </UnstyledButton>
          </div>
        ) : null}

        {viewMode.mounted.board ? (
          <div className={cx(styles.pane, !viewMode.isBoardView && styles.hiddenPane)}>
            <NotesBoard
              columns={columns}
              error={error}
              filtered={notesFilter.active}
              loading={loading}
              onOpen={activeNote.open}
            />
          </div>
        ) : null}

        {viewMode.mounted.table ? (
          <div className={cx(styles.pane, viewMode.isBoardView && styles.hiddenPane)}>
            <NotesTable
              filtered={notesFilter.active}
              loading={loading}
              onOpen={activeNote.open}
              onSort={sortBy}
              rows={rows}
              sort={sort}
            />
          </div>
        ) : null}
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.content}
        items={visibleItems}
        loading={activeNote.loading}
        onClose={activeNote.close}
        onNext={visibleItems.length > 1 ? () => activeNote.step(1) : null}
        onOpen={activeNote.open}
        onPrevious={visibleItems.length > 1 ? () => activeNote.step(-1) : null}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={position}
      />
    </>
  );
};

export default GovJobNotes;
